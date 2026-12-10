import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Renderização segura de Markdown: HTML bruto é ignorado (skipHtml) e URLs passam
 * pelo filtro padrão do react-markdown (bloqueia javascript:, data: etc.).
 */
export function Markdown({ children, className = "" }: { children: string | null | undefined; className?: string }) {
  if (!children) return null;
  return (
    <div className={`prose-vero ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          a: ({ href, children: c }) => (
            <a href={href} target={href?.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer nofollow">
              {c}
            </a>
          ),
          img: () => null,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
