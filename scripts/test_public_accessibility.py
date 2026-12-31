"""Offline school layout checks. Set AXE_JS to a trusted axe-core 4.11.1 axe.min.js for WCAG checks."""
import mimetypes
import json
import os
from pathlib import Path
import re
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WIDTHS = (320, 390, 768, 1024, 1440, 1920, 2560, 3440)
SCHOOLS = ('english/', 'portuguese/')
CHANGED = (*SCHOOLS, 'report/', 'blog/why-study-live-londrina-brazil/',
           'blog/discover-parana-beyond-usual-itinerary/', 'blog/parana-coffee-culture-language/')
BILINGUAL = ('', *CHANGED, 'contact/', 'book/', 'availability/', 'pricing/', 'school-admin/')


def photo_chapter_routes():
    routes = set()
    for path in ROOT.rglob('index.html'):
        if any(part.startswith('.') for part in path.relative_to(ROOT).parts):
            continue
        source = path.read_text(encoding='utf-8', errors='replace')
        if not re.search(r'<html\b[^>]*\bdata-public\b', source, re.IGNORECASE):
            continue
        if not re.search(r'\bclass=["\'][^"\']*\bchapter\b', source):
            continue
        if not re.search(r'\bclass=["\'][^"\']*\bplate\b', source):
            continue
        route = path.parent.relative_to(ROOT).as_posix()
        routes.add('' if route == '.' else route + '/')
    return tuple(sorted(routes))


PHOTO_CHAPTERS = photo_chapter_routes()
PAGES = list(dict.fromkeys(
    [prefix + route for prefix in ('', 'pt-br/') for route in BILINGUAL]
    + list(PHOTO_CHAPTERS) + ['campus/', 'campus/room/']))
RESPONSIVE = set(CHANGED) | set(PHOTO_CHAPTERS) | {'', 'pt-br/'}


def local_only(route):
    target = urlsplit(route.request.url)
    if target.hostname != 'ash-tra.com':
        return route.abort()
    path = (ROOT / target.path.strip('/')).resolve()
    if path.is_dir():
        path = path / 'index.html'
    if not path.is_relative_to(ROOT) or not path.is_file():
        return route.abort()
    route.fulfill(path=path, content_type=mimetypes.guess_type(str(path))[0])


def footer_image_contrast(page):
    return page.evaluate("""() => {
      const footer = document.querySelector('footer.at-foot');
      if (!footer) return null;
      const style = getComputedStyle(footer);
      const opacity = Number(style.getPropertyValue('--coast-contrast-overlay').trim());
      const photoGradient = getComputedStyle(footer,'::before').backgroundImage;
      const alphaStops = [...photoGradient.matchAll(/rgba\\(\\s*\\d+,\\s*\\d+,\\s*\\d+,\\s*([\\d.]+)\\s*\\)/g)]
        .map(match => Number(match[1]));
      const canvas = document.createElement('canvas').getContext('2d');
      canvas.fillStyle = style.getPropertyValue('--night').trim();
      const value = canvas.fillStyle;
      const hex = value.match(/^#([0-9a-f]{6})$/i);
      const rgb = value.match(/^rgb\\((\\d+),\\s*(\\d+),\\s*(\\d+)\\)$/);
      if ((!hex && !rgb) || !Number.isFinite(opacity) || !alphaStops.length) return {error:'unreadable photo overlay'};
      const actualOpacity = Math.min(...alphaStops);
      const night = hex ? hex[1].match(/../g).map(channel => parseInt(channel,16)) : rgb.slice(1).map(Number);
      // Assume every photo pixel is pure white, the brightest possible image.
      const background = night.map(channel => channel * actualOpacity + 255 * (1 - actualOpacity));
      const luminance = rgb => {
        const values = rgb.map(value => value / 255).map(value =>
          value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
        return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
      };
      const back = luminance(background);
      const walker = document.createTreeWalker(footer, NodeFilter.SHOW_TEXT);
      const items = [];
      while (walker.nextNode()) {
        const text = walker.currentNode.textContent.trim();
        const node = walker.currentNode.parentElement;
        if (!text || !node?.getClientRects().length) continue;
        const colour = getComputedStyle(node).color.match(/[\\d.]+/g)?.map(Number);
        if (!colour || colour.length < 3) {
          items.push({text:text.slice(0,60),ratio:0});
          continue;
        }
        let alpha = colour.length > 3 ? colour[3] : 1;
        for (let parent = node; parent && parent !== footer.parentElement; parent = parent.parentElement) {
          alpha *= Number(getComputedStyle(parent).opacity);
        }
        const foreground = colour.slice(0,3).map((channel,index) => channel * alpha + background[index] * (1-alpha));
        const fore = luminance(foreground);
        items.push({text:text.slice(0,60),ratio:(Math.max(fore,back)+0.05)/(Math.min(fore,back)+0.05)});
      }
      return {opacity,actualOpacity,minimum:Math.min(...items.map(item=>item.ratio)),failures:items.filter(item=>item.ratio<4.5)};
    }""")


def photo_caption_contrast(page):
    return page.evaluate("""() => {
      const luminance = rgb => {
        const values = rgb.map(value => value / 255).map(value =>
          value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
        return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
      };
      const captions = [...document.querySelectorAll('main .editorial-photo figcaption')]
        .filter(caption => caption.getClientRects().length);
      const failures = [];
      for (const caption of captions) {
        const background = getComputedStyle(caption).backgroundColor.match(/[\\d.]+/g)?.map(Number);
        if (!background || background.length < 4) {
          failures.push({caption:caption.textContent.trim().slice(0,80),reason:'unreadable caption overlay'});
          continue;
        }
        // Treat every source-photo pixel as pure white, then composite caption text alpha.
        const back = background.slice(0,3).map(channel => channel * background[3] + 255 * (1-background[3]));
        const backLuminance = luminance(back);
        const items = [...caption.querySelectorAll('*')]
          .filter(node => node.getClientRects().length && node.textContent.trim())
          .map(node => {
            const colour = getComputedStyle(node).color.match(/[\\d.]+/g)?.map(Number);
            if (!colour || colour.length < 3) return {text:node.textContent.trim().slice(0,60),ratio:0};
            const fore = colour.slice(0,3).map((channel,index) => colour.length > 3 ? channel * colour[3] + back[index] * (1-colour[3]) : channel);
            const foreLuminance = luminance(fore);
            return {text:node.textContent.trim().slice(0,60),ratio:(Math.max(foreLuminance,backLuminance)+0.05)/(Math.min(foreLuminance,backLuminance)+0.05)};
          });
        failures.push(...items.filter(item => item.ratio < 4.5).map(item => ({caption:caption.textContent.trim().slice(0,80),...item})));
      }
      return failures;
    }""")


def edbot_dialog_relationship(page):
    return page.evaluate("""() => {
      const launchers = [...document.querySelectorAll('button.astra-edbot')];
      const dialogs = [...document.querySelectorAll('dialog#edbot')];
      if (launchers.length !== 1 || dialogs.length !== 1) return 'expected one EdBot launcher and dialog';
      const launcher = launchers[0];
      const dialog = dialogs[0];
      const label = document.getElementById(dialog.getAttribute('aria-labelledby'));
      if (launcher.getAttribute('aria-controls') !== dialog.id) return 'launcher does not control the dialog';
      if (launcher.getAttribute('aria-haspopup') !== 'dialog') return 'launcher does not identify a dialog popup';
      if (!label || !label.textContent.trim()) return 'dialog has no resolved accessible name';
      if (launcher.getAttribute('aria-expanded') !== String(dialog.open)) return 'expanded state does not match dialog state';
      return null;
    }""")


def review_symbol_contrast(page):
    return page.evaluate("""() => {
      const symbols=[...document.querySelectorAll('.field-review-stars,[data-review-prev],[data-review-next]')];
      if(symbols.length!==3)return 'expected three visible student-review symbols';
      const rgb=value=>value.match(/[\\d.]+/g)?.map(Number);
      const luminance=channels=>{
        const linear=channels.slice(0,3).map(value=>value/255).map(value=>
          value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
        return .2126*linear[0]+.7152*linear[1]+.0722*linear[2];
      };
      for(const element of symbols){
        const foreground=rgb(getComputedStyle(element).color);
        let background=null;
        for(let parent=element;parent;parent=parent.parentElement){
          const style=getComputedStyle(parent),value=rgb(style.backgroundColor);
          if(style.backgroundImage!=='none')return 'review symbol has an unmeasured image or gradient background';
          if(value&&value.length>=3&&(value.length<4||value[3]>=.999)){background=value.slice(0,3);break;}
        }
        if(!foreground||!background)return 'review symbol colors could not be measured';
        const a=luminance(foreground),b=luminance(background);
        const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
        if(ratio<3)return `${element.className||element.getAttribute('aria-label')}: ${ratio.toFixed(2)}:1`;
      }
      return null;
    }""")


def school_cover_contrast(page):
    return page.evaluate("""() => {
      if (document.documentElement.dataset.school !== 'english') return null;
      const figure = document.querySelector('main .front > .editorial-photo');
      if (!figure || figure.closest('main')?.dataset.layout !== 'atlantic') return null;
      const overlay = getComputedStyle(figure, '::after');
      const alpha = value => {
        const match = value.match(/rgba\\(\\s*\\d+\\s*,\\s*\\d+\\s*,\\s*\\d+\\s*,\\s*([\\d.]+)\\s*\\)/);
        return match ? Number(match[1]) : null;
      };
      const copy = [...document.querySelectorAll('main .front > .mast, main .front > .lead')]
        .filter(node => node.getClientRects().length);
      const imageRect = figure.getBoundingClientRect();
      const copyRects = copy.map(node => node.getBoundingClientRect());
      const overlappingCopy = copyRects.filter(rect => rect.left < imageRect.right && rect.right > imageRect.left);
      const copyRight = Math.max(...overlappingCopy.map(rect => Math.min(rect.right, imageRect.right)), imageRect.left);
      const copyTop = Math.min(...overlappingCopy.map(rect => rect.top), imageRect.bottom);
      const caption = figure.querySelector('figcaption');
      const captionRect = caption?.getBoundingClientRect();
      const collisions = captionRect ? copy.filter(node => {
        const rect = node.getBoundingClientRect();
        return rect.left < captionRect.right && rect.right > captionRect.left &&
          rect.top < captionRect.bottom && rect.bottom > captionRect.top;
      }).map(node => node.className || node.tagName) : [];
      return {
        backgroundAlpha: alpha(overlay.backgroundColor),
        gradientAlphas: [...overlay.backgroundImage.matchAll(/rgba\\(\\s*\\d+\\s*,\\s*\\d+\\s*,\\s*\\d+\\s*,\\s*([\\d.]+)\\s*\\)/g)].map(match => Number(match[1])),
        gradientStops: [...overlay.backgroundImage.matchAll(/rgba\\(\\s*\\d+\\s*,\\s*\\d+\\s*,\\s*\\d+\\s*,\\s*([\\d.]+)\\s*\\)\\s*([\\d.]+)%/g)].map(match => ({alpha:Number(match[1]),position:Number(match[2])})),
        textOverPhoto: overlappingCopy.length > 0,
        textExtent: imageRect.width ? (copyRight - imageRect.left) / imageRect.width : 1,
        textTop: imageRect.height ? (copyTop - imageRect.top) / imageRect.height : 1,
        captionInsetTop: captionRect ? captionRect.top - imageRect.top : null,
        captionCopyCollisions: collisions,
      };
    }""")


def chapter_photo_contrast(page):
    return page.evaluate("""() => {
      const luminance = rgb => {
        const values = rgb.map(value => value / 255).map(value =>
          value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
        return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
      };
      const rgb = value => {
        const channels = value.match(/[\\d.]+/g)?.map(Number);
        return channels?.length >= 3 ? channels.slice(0,3) : null;
      };
      const failures = [];
      for (const chapter of document.querySelectorAll('main.prospect .chapter:has(.plate)')) {
        const image = chapter.querySelector('.plate');
        const imageRect = image.getBoundingClientRect();
        const chapterBackground = getComputedStyle(chapter).backgroundColor;
        const backgroundChannels = rgb(chapterBackground);
        const backgroundAlpha = chapterBackground.match(/rgba\\([^)]*,\\s*([\\d.]+)\\s*\\)/)?.[1];
        const opacity = Number(getComputedStyle(image).opacity);
        const brightness = getComputedStyle(image).filter.match(/brightness\\(([\\d.]+)\\)/)?.[1];
        const imageFactor = opacity * (brightness === undefined ? 1 : Number(brightness));
        if (!backgroundChannels || (backgroundAlpha && Number(backgroundAlpha) !== 1) || !Number.isFinite(imageFactor)) {
          failures.push({chapter:chapter.id,reason:'unreadable image contrast envelope'});
          continue;
        }
        // Assume the brightest possible image pixel, then apply its filter and opacity over the card.
        const photo = backgroundChannels.map(channel => channel * (1-imageFactor) + 255 * imageFactor);
        const back = luminance(photo);
        for (const node of chapter.querySelectorAll('h2,h3,p,a,summary,li')) {
          if (!node.getClientRects().length || node.closest('figcaption') || node.closest('[aria-hidden="true"]')) continue;
          const rect = node.getBoundingClientRect();
          if (rect.left >= imageRect.right || rect.right <= imageRect.left || rect.top >= imageRect.bottom || rect.bottom <= imageRect.top) continue;
          const colour = rgb(getComputedStyle(node).color);
          if (!colour) {
            failures.push({chapter:chapter.id,text:node.textContent.trim().slice(0,60),reason:'unreadable foreground'});
            continue;
          }
          const fore = luminance(colour);
          const ratio = (Math.max(fore,back)+0.05)/(Math.min(fore,back)+0.05);
          if (ratio < 4.5) failures.push({chapter:chapter.id,text:node.textContent.trim().slice(0,60),ratio});
        }
      }
      return failures;
    }""")


def editorial_photo_caption_layout(page):
    return page.evaluate("""() => [...document.querySelectorAll(
      'main.about-editorial[data-layout="portrait"] .editorial-photo figcaption.photo-caption-copy'
    )].filter(caption => caption.getClientRects().length).flatMap(caption => {
      const title = caption.querySelector('.photo-caption-title');
      if (!title || !title.getClientRects().length) return [];
      const width = title.getBoundingClientRect().width;
      return width >= caption.getBoundingClientRect().width * 0.72
        ? []
        : [{title:title.textContent.trim().slice(0,60),captionWidth:caption.getBoundingClientRect().width,titleWidth:width}];
    })""")


def home_cover_contrast(page):
    return page.evaluate("""() => {
      const cover = document.querySelector('main.home-atlas .home-cover');
      const copy = cover?.querySelector('.home-cover-copy');
      if (!cover || !copy) return null;
      const image = cover.querySelector('.plate');
      const overlay = getComputedStyle(cover, '::after').backgroundImage;
      const scrimAlphas = [...overlay.matchAll(/rgba\\(\\s*\\d+\\s*,\\s*\\d+\\s*,\\s*\\d+\\s*,\\s*([\\d.]+)\\s*\\)/g)]
        .map(match => Number(match[1]));
      const panel = getComputedStyle(copy);
      const panelChannels = panel.backgroundColor.match(/[\\d.]+/g)?.map(Number);
      const panelAlpha = panelChannels?.[3] ?? 1;
      const rgb = panelChannels?.slice(0,3);
      const luminance = channels => {
        const values = channels.map(value => value / 255).map(value =>
          value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
        return .2126 * values[0] + .7152 * values[1] + .0722 * values[2];
      };
      const worstBackground = rgb?.map(value => value * panelAlpha + 255 * (1-panelAlpha));
      const back = worstBackground ? luminance(worstBackground) : null;
      const text = [...copy.querySelectorAll('h1,p,a')].filter(node => node.getClientRects().length);
      const ratios = text.map(node => {
        const channels = getComputedStyle(node).color.match(/[\\d.]+/g)?.map(Number);
        if (!channels || !back) return 0;
        const fore = luminance(channels.slice(0,3));
        const ownBackground = getComputedStyle(node).backgroundColor.match(/[\\d.]+/g)?.map(Number);
        const background = ownBackground?.length >= 3
          ? luminance(ownBackground.slice(0,3).map((value,index) =>
              value * (ownBackground[3] ?? 1) + worstBackground[index] * (1-(ownBackground[3] ?? 1))))
          : back;
        return (Math.max(fore,background)+.05)/(Math.min(fore,background)+.05);
      });
      const minimumTextContrast = ratios.length ? Math.min(...ratios) : 0;
      const maximumImageScrim = scrimAlphas.length ? Math.max(...scrimAlphas) : 1;
      const imageVisible = !!image && image.complete && image.naturalWidth > 0 &&
        getComputedStyle(image).opacity === '1' && image.getBoundingClientRect().width > 0;
      return {
        imageVisible,
        panelAlpha,
        minimumTextContrast,
        maximumImageScrim,
        valid: imageVisible && panelAlpha >= .9 && minimumTextContrast >= 4.5 && maximumImageScrim <= .35,
      };
    }""")


def main():
    axe = os.environ.get('AXE_JS')
    pages = layouts = manual = 0
    manual_rules = set()
    manual_details = []
    failures = []
    with sync_playwright() as runner:
        browser = runner.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'))
        page = browser.new_page(reduced_motion='reduce', service_workers='block')
        page.route('**/*', local_only)
        for width in WIDTHS:
            page.set_viewport_size({'width': width, 'height': 860})
            for route in PAGES:
                school = route.removeprefix('pt-br/') in SCHOOLS
                if route.removeprefix('pt-br/') not in RESPONSIVE and width not in (390, 1440):
                    continue
                response = page.goto('https://ash-tra.com/' + route)
                assert response.ok and page.locator('main').count(), (width, route)
                page.evaluate('document.fonts.ready')
                layouts += 1
                if page.evaluate('document.documentElement.scrollWidth > innerWidth'):
                    failures.append((route, width, 'horizontal overflow'))
                if page.locator('html[data-public]').count():
                    home_cover = home_cover_contrast(page)
                    if home_cover and not home_cover['valid']:
                        failures.append((route, width, 'home cover image visibility and copy contrast', home_cover))
                    if route == 'about/' and width in (390, 1440):
                        if page.locator('main .editorial-photo[aria-labelledby], main .editorial-photo[aria-describedby]').count():
                            failures.append((route, width, 'unresolved founder photo accessible relation'))
                    cover = school_cover_contrast(page)
                    if cover:
                        if width <= 768:
                            strong_stops = [stop['position'] for stop in cover['gradientStops'] if stop['alpha'] >= 0.84]
                            if not strong_stops or (cover['textOverPhoto'] and min(strong_stops) / 100 > cover['textTop']):
                                failures.append((route, width, 'school cover contrast overlay', cover))
                            if cover['captionInsetTop'] is None or not 0 <= cover['captionInsetTop'] <= 24 or cover['captionCopyCollisions']:
                                failures.append((route, width, 'school cover caption clearance', cover))
                        elif len(cover['gradientStops']) < 3 or cover['gradientStops'][0]['alpha'] < 0.84 or cover['gradientStops'][1]['alpha'] < 0.84 or (cover['textOverPhoto'] and cover['textExtent'] > cover['gradientStops'][1]['position'] / 100):
                            failures.append((route, width, 'school cover contrast overlay', cover))
                    chapter_contrast = chapter_photo_contrast(page)
                    if chapter_contrast:
                        failures.append((route, width, 'chapter photo text contrast', chapter_contrast))
                    dialog_failure = edbot_dialog_relationship(page)
                    if dialog_failure:
                        failures.append((route, width, 'EdBot dialog relationship', dialog_failure))
                    footer = footer_image_contrast(page)
                    if footer and (footer.get('error') or footer['opacity'] < 0.75 or footer['actualOpacity'] < 0.75 or footer['minimum'] < 4.5 or footer['failures']):
                        failures.append((route, width, 'footer image text contrast', footer))
                    captions = photo_caption_contrast(page)
                    if captions:
                        failures.append((route, width, 'photo caption image text contrast', captions))
                    caption_layout = editorial_photo_caption_layout(page)
                    if caption_layout:
                        failures.append((route, width, 'editorial photo caption title width', caption_layout))
                    language_nav=page.locator('nav.at-language-switch[aria-label="Reading language"]')
                    if language_nav.count()!=1:
                        failures.append((route,width,'named language navigation landmark'))
                    formats=page.locator('.field-programme-strip')
                    if formats.count() and formats.get_attribute('role')!='group':
                        failures.append((route,width,'named study format group'))
                    if route in ('','pt-br/') and width==390:
                        section=page.locator('section.field-discovery')
                        if section.get_attribute('aria-labelledby')!='field-discovery-title' or not page.locator('#field-discovery-title').count():
                            failures.append((route,width,'study discovery accessible name'))
                        launcher=page.locator('button.astra-edbot')
                        dialog=page.locator('dialog#edbot')
                        if launcher.count()!=1 or dialog.count()!=1 or launcher.get_attribute('aria-controls')!='edbot':
                            failures.append((route,width,'EdBot control target'))
                        else:
                            launcher.click()
                            if not dialog.evaluate('(node)=>node.open') or launcher.get_attribute('aria-expanded')!='true':
                                failures.append((route,width,'EdBot dialog opens with expanded state'))
                            page.locator('dialog#edbot .edbot-close').click()
                            if dialog.evaluate('(node)=>node.open') or launcher.get_attribute('aria-expanded')!='false':
                                failures.append((route,width,'EdBot dialog closes and resets expanded state'))
                if school:
                    links = page.locator('.place-film figcaption a')
                    assert links.count() >= 2
                    if not links.evaluate_all("""links => links.every(a =>
                        parseFloat(getComputedStyle(a).borderBottomWidth) >= 1)"""):
                        failures.append((route, width, 'credit link underline'))
                if route.endswith('pricing/'):
                    links=page.locator('main.financial-composition .chapter .prose a, main.financial-composition .lab > a')
                    if not links.evaluate_all("""items => items.length>0 && items.every(a =>
                        getComputedStyle(a).textDecorationLine.includes('underline'))"""):
                        failures.append((route,width,'pricing prose link underline'))
                if route in ('','pt-br/'):
                    symbol_failure=review_symbol_contrast(page)
                    if symbol_failure: failures.append((route,width,'review symbol contrast',symbol_failure))
                if not axe or width not in (390, 1440):
                    continue
                page.add_script_tag(path=axe)
                result = page.evaluate("""async () => {
                    const {violations, incomplete} = await axe.run(document, {
                      runOnly: {type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}
                    });
                    return {manual:incomplete.map(rule=>({id:rule.id,description:rule.description,
                      nodes:rule.nodes.map(node=>({target:node.target,summary:node.failureSummary,
                        checks:[...node.any,...node.all,...node.none].map(check=>check.message)}))})),
                      issues:violations.map(v => [v.id,v.nodes.map(node => node.target)])};
                }""")
                pages += 1
                manual += len(result['manual'])
                manual_rules.update(rule['id'] for rule in result['manual'])
                if os.environ.get('AXE_DETAILS_OUT'):
                    manual_details.extend({'route':route,'width':width,**rule} for rule in result['manual'])
                failures.extend((route, width, issue) for issue in result['issues'])
        browser.close()
    print(f'{layouts} layouts, {pages} axe scans, {manual} incomplete rule results across {sorted(manual_rules)} for manual review')
    if not axe:
        print('AXE_JS unset. Only layout and school credit styling checked.')
    details_out=os.environ.get('AXE_DETAILS_OUT')
    if details_out:
        Path(details_out).write_text(json.dumps(manual_details,ensure_ascii=False,indent=2)+'\n')
        print(f'Wrote {len(manual_details)} incomplete rule details to {details_out}')
    assert not failures, failures


if __name__ == '__main__':
    main()
