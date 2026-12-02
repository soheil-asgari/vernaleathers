/**
 * Renders a JSON-LD script tag for structured data. Server component; the
 * payload is serialized once per render.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
