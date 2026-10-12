import { readabilityExtract } from './vendor/wigolo/extraction/readability.ts';
import { htmlToMarkdown, resolveRelativeUrls } from './vendor/wigolo/extraction/markdown.ts';
import { stripBoilerplateMarkdown } from './vendor/wigolo/extraction/boilerplate.ts';
import { sanitizeExtractedMarkdown } from './vendor/wigolo/extraction/markdown-sanitize.ts';
import { extractMetadata } from './vendor/wigolo/extraction/metadata.ts';
import { extractStructured } from './vendor/wigolo/extraction/structured.ts';
import { extractStructuredData } from './vendor/wigolo/extraction/structured-data.ts';
import { parseHTML } from 'linkedom';
import { stripBoilerplateDom } from './vendor/wigolo/extraction/boilerplate.ts';
export { extractMetadata, extractStructured, extractStructuredData };
export function extractText(html: string, url: string) {
 const article=readabilityExtract(html,url);
 // A site's primary landmark can contain substantive introductions and tables
 // outside the article chosen by Readability. Preserve that complete landmark
 // before applying the same upstream Markdown conversion and sanitization.
 let landmark;
 try {
  const {document}=parseHTML(html);stripBoilerplateDom(document);
  const main=document.querySelector('main,[role="main"]');
  if(main){for(const node of main.querySelectorAll('nav,[role="navigation"]'))node.remove();const markdown=htmlToMarkdown(main.innerHTML);if(markdown.length>=100)landmark=markdown;}
 } catch { /* Existing upstream fallback remains available for malformed HTML. */ }
 const text=sanitizeExtractedMarkdown(stripBoilerplateMarkdown(resolveRelativeUrls(landmark??article?.markdown??htmlToMarkdown(html),url)));
 return {text,title:article?.title||extractMetadata(html).title||'',method:landmark?'main-landmark':article?'readability':'html-markdown'};
}
