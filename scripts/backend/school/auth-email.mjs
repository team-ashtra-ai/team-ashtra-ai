// Export a narrowly scoped Auth config patch. No credentials, SMTP changes,
// redirect overrides or activation switches are part of this export.
import {sample} from '../../../supabase/functions/send-approved-email/template.mjs';
import {pathToFileURL} from 'node:url';
const types={confirmation:'verify',recovery:'recovery',magic_link:'magic',invite:'invite',
  email_change:'email_change',reauthentication:'reauthentication',password_changed_notification:'password_changed'};
export function authTemplates(){
  const fields={};
  for(const [key,id] of Object.entries(types)){
    const [en,pt]=['en','pt-BR'].map(lang=>sample(id,lang,'parent'));
    const bilingual=field=>'{{ if eq (printf "%v" .Data.locale) "pt-BR" }}'+pt[field]+'{{ else }}'+en[field]+'{{ end }}';
    fields['mailer_subjects_'+key]=bilingual('subject');
    const html=bilingual('html').replaceAll('https://ash-tra.com/campus/#auth-preview','{{ .ConfirmationURL }}')
      .replaceAll('024681','{{ .Token }}');
    if(id!=='password_changed'&&html.split(id==='reauthentication'?'{{ .Token }}':'{{ .ConfirmationURL }}').length!==3)
      throw Error('Missing Auth action for '+id);
    fields['mailer_templates_'+key+'_content']=html;
  }
  return fields;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(authTemplates(),null,2));
