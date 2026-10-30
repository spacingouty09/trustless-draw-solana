import {
  createFileRoute,
  Outlet,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { PRODUCT_NAME } from "@/lib/product";
import { errorMessage } from "@/lib/utils";

export const Route = createFileRoute("/organizer")({
  head: () => ({
    meta: [
      { title: `Organizer · ${PRODUCT_NAME}` },
      { name: "description", content: "Create on-chain-committed giveaways and draw winners." },
    ],
  }),
  component: () => <Outlet />,
  errorComponent: OrganizerError,
});

function OrganizerError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-2xl px-6 py-16 text-center">
      <h1 className="text-xl font-semibold text-destructive">Organizer error</h1>
      <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">
        {errorMessage(error)}
      </p>
      <button
        type="button"
        onClick={() => {
          reset();
          router.invalidate();
        }}
        className="mt-6 rounded-md border border-border px-4 py-2 text-sm hover:bg-muted"
      >
        Try again
      </button>
    </div>
  );
}
