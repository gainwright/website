// One record is either a "Before our call" page or a proposal. These pick the right slides, address
// and covering note for whichever it is, so the routes and the editor need not know the difference.
import { defaultMessage, renderDeck, SITE } from "./deck";
import { proposalMessage, proposalUrl, renderProposal } from "./proposal";
import type { Rec } from "./store";

export const isProposal = (rec: Rec) => rec.kind === "proposal" && !!rec.proposal;
export const renderPage = (rec: Rec) => (isProposal(rec) ? renderProposal(rec) : renderDeck(rec));
export const urlFor = (rec: Rec) => (isProposal(rec) ? proposalUrl(rec) : `${SITE}/for/${rec.id}`);
export const messageFor = (rec: Rec) => (isProposal(rec) ? proposalMessage(rec) : defaultMessage(rec));
