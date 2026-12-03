import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getPublicLegalDocument, type LegalDocumentType } from "../features/legalDocuments/legalDocuments.api";
import { Container } from "../components/ui/Container";

interface Props {
  documentType: LegalDocumentType;
  fallbackTitle: string;
}

export default function LegalDocumentPage({ documentType, fallbackTitle }: Props) {
  const document = useQuery({
    queryKey: ["legal-documents", "public", documentType],
    queryFn: () => getPublicLegalDocument(documentType),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  return (
    <section className="min-h-[60vh] bg-background py-12 sm:py-16">
      <Container>
        <div className="mx-auto max-w-4xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-secondary">KPX Academy · Legal</p>
          <h1 className="mt-3 font-heading text-3xl font-bold text-primary sm:text-4xl">
            {document.data?.title ?? fallbackTitle}
          </h1>

          {document.isLoading && <p className="mt-8 text-sm text-text-muted">Loading the current published document…</p>}
          {document.isError && (
            <div role="status" className="mt-8 rounded-card border border-border bg-surface p-6">
              <h2 className="font-semibold text-primary">This document is not published yet</h2>
              <p className="mt-2 text-sm leading-6 text-text-muted">
                KPX Academy has not published the current version of this document. Please contact the Academy if you need information before proceeding.
              </p>
              <Link to="/about" className="mt-4 inline-flex text-sm font-semibold text-secondary underline underline-offset-4">Contact KPX Academy</Link>
            </div>
          )}

          {document.data && (
            <>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-text-muted">
                <span>Version {document.data.version}</span>
                <span>Effective {document.data.effectiveAt ? new Date(document.data.effectiveAt).toLocaleDateString() : "on publication"}</span>
              </div>
              <article className="mt-8 rounded-card border border-border bg-surface p-5 sm:p-8">
                <div className="whitespace-pre-wrap break-words text-sm leading-7 text-text-muted">{document.data.content}</div>
              </article>
            </>
          )}
        </div>
      </Container>
    </section>
  );
}
