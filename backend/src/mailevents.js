/* In-process notices from the mail sync to the people's open browsers (Server-Sent Events, routes/mailbox.js).
   'mail'    (uid, { id, thread, fromName, fromAddr, subject, snippet, at })  a new email arrived for this person
   'changed' (uid, { added, updated })                                        a sync run stored or changed emails */
import { EventEmitter } from 'node:events';

export const mailBus = new EventEmitter();
mailBus.setMaxListeners(0);
