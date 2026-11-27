import type { TrpcContext } from "../_core/context";

/** An anonymous (not-yet-signed-up) visitor owns a project via the anonymousId cookie; a signed-in user via userId. */
export function canAccessProject(
  project: { userId: number | null; anonymousId: string | null },
  ctx: Pick<TrpcContext, "user" | "anonymousId">
): boolean {
  if (ctx.user) return project.userId === ctx.user.id;
  return project.userId === null && project.anonymousId === ctx.anonymousId;
}
