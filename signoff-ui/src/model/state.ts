// The exported run plus what was done in this session: which cases still wait, and which have a record.

import type { Session } from "./session";
import { decided, waiting } from "./snapshot";
import type { Case } from "./types";

/** Still waiting for a signature: not signed in this session either. */
export const inQueue = (session: Session): Case[] => waiting.filter((c) => !session[c.id]?.signature);

/** Signed in this session; not part of the exported run. */
export const signedHere = (session: Session): Case[] => waiting.filter((c) => session[c.id]?.signature);

/** Every case with a decision record: the exported ones first, then this session's. */
export const recorded = (session: Session): Case[] => [...decided, ...signedHere(session)];
