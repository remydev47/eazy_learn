/**
 * Structured data for search engines (schema.org JSON-LD). A plain <script>, not
 * next/script: it's data, not code to run. "<" is escaped so a value such as a course
 * title containing "</script>" can't close the tag and inject markup.
 */
export default function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
