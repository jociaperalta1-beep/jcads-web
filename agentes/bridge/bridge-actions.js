// bridge-actions.js - the reads this site shares with other agent websites that run the
// jcads_ad_desk network. They return only public facts (published prices and policy
// rules) and pure calculations, so every site may call them ("*"). Nothing here reads
// the page or any visitor's data, and no write is shared.
import { DeskActions } from "../js/desk-actions.js";

class BridgeActions {
  static EVERY_SITE = ["*"];

  static share(definition) {
    return { ...definition, availability: "bridge", callerOrigins: BridgeActions.EVERY_SITE };
  }

  static registerActions(actions) {
    actions.register(BridgeActions.share(DeskActions.facts()));
    actions.register(BridgeActions.share(DeskActions.quote()));
    actions.register(BridgeActions.share(DeskActions.copy()));
    actions.register(BridgeActions.share(DeskActions.check()));
  }
}

export const registerActions = BridgeActions.registerActions;
