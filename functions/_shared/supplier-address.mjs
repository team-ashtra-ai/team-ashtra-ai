// Address is a production-only binding, never included in source or preview.
const routes=new Map([['/legal/terms/','Physical business address: '],['/pt-br/legal/terms/','Endereço físico do prestador: ']]);
export function supplierAddress(request,env) {
  const url=new URL(request.url);
  if (!['https://ash-tra.com','https://www.ash-tra.com'].includes(url.origin)) return null;
  const path=url.pathname.endsWith('/')?url.pathname:url.pathname+'/';
  const label=routes.get(path);
  const value=env.ASHTRA_SUPPLIER_SERVICE_ADDRESS;
  if (!label || typeof value!=='string' || !value.trim() || value.length>280 || /[\u0000-\u001f\u007f]/.test(value)) return null;
  return label+value.trim();
}
export async function renderSupplier(context) {
  const response=await context.next();
  const line=supplierAddress(context.request,context.env);
  if (!line || response.status!==200 || !response.headers.get('content-type')?.includes('text/html')) return response;
  const rewritten=new HTMLRewriter().on('#supplier-service-address',{
    element(element){element.removeAttribute('hidden');element.setInnerContent(line);}
  }).transform(response);
  const output=new Response(rewritten.body,rewritten);
  output.headers.set('Cache-Control','private, no-store');
  output.headers.set('X-Robots-Tag','noindex, noarchive');
  return output;
}
