import {BasketIcon, CogIcon, DocumentIcon} from "@sanity/icons"
import AddMusicTool from "./components/AddMusicTool/AddMusicTool"
import Transactions from "./components/Transactions"
import type {StructureResolver} from "sanity/structure"
import {sitePages} from "./sitePages"

function pageItem(S: Parameters<StructureResolver>[0], page: (typeof sitePages)[number]) {
  return S.listItem()
    .id(`website-page-${page.id}`)
    .title(page.title)
    .icon(DocumentIcon)
    .child(S.document().id(`website-page-editor-${page.id}`).schemaType("page").documentId(page.id).title(page.title))
}

export const structure: StructureResolver = (S) => S.list().id("website-content-root").title("Website Content").items([
  S.listItem().id("global-settings").title("Global Settings").icon(CogIcon).child(S.document().id("global-settings-editor").schemaType("siteSettings").documentId("site-settings").title("Global Settings")),
  S.listItem().id("website-pages").title("Website Pages").icon(DocumentIcon).child(S.list().id("website-pages-list").title("Website Pages").items(sitePages.map((page) => pageItem(S, page)))),
  S.listItem().id("music-store").title("Music Store").icon(BasketIcon).child(S.component(AddMusicTool).id("music-store-panel").title("Music Store")),
  S.listItem().id("transactions").title("Transactions").icon(BasketIcon).child(S.component(Transactions).id("transactions-panel").title("Transactions")),
])
