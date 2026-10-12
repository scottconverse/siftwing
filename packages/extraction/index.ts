import { readabilityExtract } from './vendor/wigolo/extraction/readability.ts';
import { htmlToMarkdown, resolveRelativeUrls } from './vendor/wigolo/extraction/markdown.ts';
import { stripBoilerplateMarkdown } from './vendor/wigolo/extraction/boilerplate.ts';
import { sanitizeExtractedMarkdown } from './vendor/wigolo/extraction/markdown-sanitize.ts';
import { extractMetadata } from './vendor/wigolo/extraction/metadata.ts';
import { extractStructured } from './vendor/wigolo/extraction/structured.ts';
import { extractStructuredData } from './vendor/wigolo/extraction/structured-data.ts';
export { extractMetadata, extractStructured, extractStructuredData };
export function extractText(html: string, url: string) {
 const article=readabilityExtract(html,url);
 const text=sanitizeExtractedMarkdown(stripBoilerplateMarkdown(resolveRelativeUrls(article?.markdown??htmlToMarkdown(html),url)));
 return {text,title:article?.title||extractMetadata(html).title||'',method:article?'readability':'html-markdown'};
}
