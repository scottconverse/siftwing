// JsonSchema interface extracted from Wigolo src/extraction/schema.ts; AGPL-3.0-only.
export interface JsonSchema {
  type?: string;
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  required?: string[];
}
