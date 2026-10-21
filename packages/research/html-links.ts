// Selected extractLinks from Wigolo src/crawl/mapper.ts, e82007e; AGPL-3.0-only.
// Keep anchor labels for existing relevance ranking. These are discovery leads,
// never evidence text; stored bytes, extraction, hashes and offsets are unchanged.
import { parseHTML } from 'linkedom';
const IGNORED_PROTOCOLS = ['javascript:', 'mailto:', 'tel:', 'data:', 'blob:', 'ftp:'];
export function retainedHtmlCanonical(html: string, origin: string): string | null {
 try {
  const {document:doc}=parseHTML(html),base=new URL(origin);
  const href=doc.querySelector('link[rel~="canonical"][href]')?.getAttribute('href');
  if(!href)return null;
  const url=new URL(href,base);
  if(url.origin!==base.origin||url.username||url.password||!['http:','https:'].includes(url.protocol))return null;
  url.hash='';return url.href;
 }catch{return null;}
}
export function retainedHtmlLinks(html: string, origin: string): string {
 if (!html?.trim()) return '';
 try {
  const {document:doc}=parseHTML(html), parsedOrigin=new URL(origin).origin;
  const seen=new Set<string>(),links:string[]=[];
  for(const anchor of Array.from(doc.querySelectorAll('a[href]')).slice(0,2000)) {
   const trimmed=anchor.getAttribute('href')?.trim();
   if(!trimmed||trimmed.startsWith('#')||IGNORED_PROTOCOLS.some(p=>trimmed.toLowerCase().startsWith(p)))continue;
   try {
    const resolved=new URL(trimmed,origin);
    if(resolved.origin!==parsedOrigin||!['http:','https:'].includes(resolved.protocol)||resolved.username||resolved.password)continue;
    resolved.hash='';const normalized=resolved.href;
    const label=(anchor.textContent??'').replace(/[\[\]\r\n]/g,' ').replace(/\s+/g,' ').trim().slice(0,180);
    if(label&&!seen.has(normalized)){seen.add(normalized);links.push(`[${label}](${normalized})`);}
    if(links.length>=200)break;
   }catch{}
  }
  return links.join('\n');
 }catch{return '';}
}
