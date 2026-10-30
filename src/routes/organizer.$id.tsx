import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { ClientOnly } from "@/components/client-only";
import { errorMessage } from "@/lib/utils";

const OrganizerManageClient = lazy(() =>
  import("@/components/organizer-manage-client").then((m) => ({
    default: m.OrganizerManageClient,
  })),
);

function ManageFallback() {
  return <div className="p-10 text-center text-muted-foreground">Loading…</div>;
}

export const Route = createFileRoute("/organizer/$id")({
  component: ManageRoute,
  errorComponent: ({ error }) => (
    <div className="mx-auto max-w-2xl px-6 py-16 text-center text-destructive">
      <p className="text-sm whitespace-pre-wrap">{errorMessage(error)}</p>
    </div>
  ),
});

function ManageRoute() {
  const { id } = Route.useParams();

  return (
    <ClientOnly fallback={<ManageFallback />}>
      <Suspense fallback={<ManageFallback />}>
        <OrganizerManageClient id={id} />
      </Suspense>
    </ClientOnly>
  );
}
