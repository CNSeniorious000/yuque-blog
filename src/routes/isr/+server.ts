import { json } from "@sveltejs/kit";
import { variants } from "#lib/locale.js";
import { config as documents } from "#lib/server/documents.js";

// The content workflow must invalidate exactly the variants this deployment serves.
export const GET = () => json(documents.isr ? variants() : [], { headers: { "Cache-Control": "no-store" } });
