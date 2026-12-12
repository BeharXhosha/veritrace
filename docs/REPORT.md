# Veritrace: battery passports you can check, not just read

## 1. Scope and features

**Problem.** From 18 February 2027 every EV, e-bike/e-scooter and industrial (>2 kWh) battery placed on the EU market must carry a digital battery passport (Regulation (EU) 2023/1542, Art. 77). Its most valuable field, the **State of Health (SoH)**, changes for 10–15 years after the battery leaves the factory, and is written by many parties the manufacturer does not control: workshops, importers, repurposers, recyclers. For an EV, the battery is 30–40 % of the car's value, yet a buyer has no way to check a listing that says "battery 96 %". The used-car market already knows this trust problem from rolled-back odometers. Art. 77 defines *what* a passport must contain; Veritrace makes what later parties write into it *verifiable*.

**What the PoC does.** Veritrace covers all three Art. 77 categories with one passport model: EV packs (installed in a vehicle, by VIN), LMT packs (e-bikes and e-scooters, by frame number) and industrial storage (installed at a site, by site ID). Every version of a passport is a TAR in the Compellio Registry, and every reader verifies it against the TAR smart contract, not against our server:

1. **Manufacturer** issues the passport: chemistry, capacity, carbon footprint, recycled content, hazardous substances, cell supplier and origin. Composition, dismantling instructions and due diligence are **sealed**: only a salted digest of each is anchored.
2. **Workshops and customs** add signed events: installation, State-of-Health tests (with state of charge, method and the report attached), ownership transfers, import, repairs. Each is a new TAR version.
3. **Buyer, dealer, bank** scan the QR code. Veritrace recomputes the checksum of every version, compares it with the one stored in the TAR contract, checks each signature against the signer's Organization TAR, and compares the dealer's claimed SoH with the last anchored test.
4. **Regulator and customs** audit every passport on one page: re-verified on-chain, signatures checked, Annex XIII data, carbon class and recycled content against the 2031 minimums; flagged items are shown. Authority accounts open the "authorities" sections.
5. **Repurposer** creates a second-life passport linked to the original (Art. 77(6)); the original is closed and frozen on-chain.
6. **Recycler** opens the sealed sections, checks them against the anchored digests in the browser, and records the recovered materials as the final version.

**How it uses the Compellio Registry API.**

| Registry API / contract | Used for |
|---|---|
| `POST /api/v1/TAR` | Root asset schema and **Battery Passport TAR Profile** (Annex XIII fields, access levels, JSON Schemas of every event); one **Organization TAR** per actor (holds its signing keys); one TAR per passport |
| `PUT /api/v1/TAR/{id}` | Every lifecycle event = new anchored version; earlier versions stay readable. Adding or revoking an organisation's key = new Organization TAR version |
| `GET /TAR/{id}`, `GET /TAR/version/{id}:{n}` | The verifier reads **all** versions |
| `POST /TAR/find` | Find a passport by VIN or serial at a workshop or the border |
| DCAPv2 `getChecksum`, `totalVersions` | Independent check over JSON-RPC: SHA-256(JCS(payload)) must equal the checksum on-chain |
| DCAPv2 `predecessor`/`successor`/`replace()` | Second-life passport linked to the original; the original is frozen on-chain |
| `dataUri` (`DCAP__UriPrefix`) | Anyone holding only the contract address can fetch the passport |

Payloads are sent already canonicalised with JCS (RFC 8785), so the anchored checksum is exactly SHA-256(JCS(payload)). Writes are queued one at a time, because the Registry does not support parallel registrations.

**Why a verifiable record matters here.** The SoH is written by many independent parties over many years, and every one of them has a reason to round it up. The Registry keeps the JSON off-chain, so the PoC includes a **tamper lab** that rewrites the SoH directly in the Registry's own storage. Every reader immediately sees a red "changed after anchoring" banner, because the on-chain checksum and the workshop's signature no longer match. Veritrace also refuses to write a new version on top of a tampered one.

**Security.** The server never holds an organisation's key. Every write is *prepare → sign → commit*: the organisation signs the exact payload (EIP-191) in its browser or own system, and the server anchors it only if the key is published in that organisation's Organization TAR, the role may record the event, the data passes the profile's schema, and the passport has not changed meanwhile.

**Status.** Working end to end, with a REST API (OpenAPI 3), a phone QR scanner, a stand-alone CLI verifier, an on-chain proof explorer (transaction, block and gas per version, from the contract's own events), Battery Health Certificates that banks verify against the contract, and Merkle selective disclosure of single sealed fields. Tests: 11 unit, 31 end-to-end against the real Registry and chain, 14 HTTP API, run by GitHub Actions on every push. **Live on a public testnet:** the whole demo lifecycle (car, e-bike and storage passports, six organisation TARs, second life, freeze, recycling) was deployed by the Compellio Registry on Etherlink Shadownet; every transaction succeeded and is public, e.g. the EV passport [0x1654…050e](https://shadownet.explorer.etherlink.com/address/0x16543ec2f922e60e4485c9669b482ca106e1050e), 7 versions, frozen by `replace()`. All explorer links are in the README. A passport costs about 0.04 XTZ to deploy and 0.0014 XTZ per new version (test tokens). Real: Registry, contracts, on-chain verification, signatures, freeze. Simplified: fictional demo data, browser-stored keys (a pilot would use passkeys), one-click demo sign-in. Next: reading SoH from the BMS (OBD) and the EU DPP-registry identifier.

**Run it.** `docker compose up -d --build`, open http://localhost:3000, click **Run the demo battery**. The README walks through all steps in about 5 minutes.

## 2. Market potential

A battery passport has many readers and many writers, and each meets Veritrace at a different point of the battery's life. We follow that order.

| Along the battery's life | Why they need it | What Veritrace gives them | Who pays, how |
|---|---|---|---|
| **1. Battery manufacturers and importers** (economic operators placing batteries on the EU market) | Legally responsible for an Art. 77 passport from 18 Feb 2027, including data written after the sale | Passport issuance on the Compellio Registry, and an open API through which workshops and repurposers keep it up to date | Per passport issued, or licence for their own DPP system |
| **2. Users and fleets** (EV owners, e-bike / e-scooter rental and delivery fleets, storage operators) | Battery value and safety depend on a health history nobody can check | One verified record per pack; fleet dashboard through the API | Fleets: subscription; private owners: free to read |
| **3. Workshops and diagnostic centres** | Their test report is a PDF nobody trusts | Signed, anchored SoH tests they can sell as a certificate | SaaS seat (about €49 / month) |
| **4. Buyers, dealers and importers of used EVs** | Battery is 30–40 % of the car's value; every listing is discounted | Scan before paying; dealer claim compared live with the anchored test | Dealer pays per verified certificate (about €20–30) |
| **5. Banks, leasing companies, insurers** | Cannot value the battery behind a loan or policy | Health certificate verifiable against the chain, without an account | API per check |
| **6. Regulators and customs** | Market surveillance of millions of passports; import checks | One audit view re-verified on-chain; "authorities" sections | Free: public verification is what creates trust |
| **7. Repurposers (second life)** | Become responsible for the new passport (Art. 77(6)); buyers want the first-life history | Linked second-life passport, original frozen on-chain | Per second-life passport |
| **8. Recyclers** | Need composition and dismantling data; must prove recovery rates (Art. 71) | Sealed sections checked against anchored digests; recovered masses as final version | Access subscription |

**Size of the opportunity.** 1,880,370 new battery-electric cars were registered in the EU in 2025: 17.4 % of all new cars, up 29.9 % on 2024 (ACEA). From February 2027 every new EV, LMT and industrial battery needs a passport, and within a few years these vehicles reach the used market, inside the EU and in neighbouring markets such as the Western Balkans; Kosovo's Energy Strategy 2022–2031 targets 15,000 EVs by 2031. Manufacturers will issue passports; what nobody covers well is the **after-sales record** written by independent parties over 10–15 years. That is Veritrace's segment.

**What people use today.** Workshop PDF reports, the dealer's word, or nothing. OEM apps show SoH only to the current owner and only for some brands. Digital product passport platforms concentrate on the manufacturer's issuance; independent workshops, customs and repurposers have no way to add records that a buyer can verify without trusting the platform.

**How we reach the first users.** Stage 1 starts where the pain is sharpest and we can meet users in person: used-EV importers, dealers and diagnostic workshops in Kosovo, plus Kosovo Customs for import records. Workshops come first, because every test they anchor creates a certificate a dealer can sell. Banks and leasing companies follow once certificates exist. We will use the BlockJump, Kutia and Compellio network to reach a first bank and an authority, and the open API to reach fleet and recycler systems.

**What a pilot needs.** Three diagnostic workshops with their existing test benches, two importers or dealers, one bank or leasing company, Kosovo Customs as a reader, and about 100 used EVs over three months. Technically: the Compellio Registry on Etherlink, passkeys instead of browser keys, and hosting. Success: share of pilot listings with a verified passport, the price gap between verified and unverified cars, and certificates checked by the bank.

**Go-to-market in three stages.**

| Stage | Users | Measured by |
|---|---|---|
| 1 · Used EVs, Kosovo (2027) | Workshops, importers, dealers, leasing, customs | Verified listings; price gap verified vs. unverified |
| 2 · Second life and storage | Repurposers, solar installers, storage operators, insurers | Packs routed to second life with a verified history |
| 3 · EU after-sales layer | Independent workshops, LMT fleets and repair networks, recyclers | Third-party events anchored per month; recycled kg with verified composition |

**Team.** Origin Labs: Behar Xhosha (Web3 lead and product manager: Registry and blockchain design, partners, pilot) and Ledion Neziri (software developer: application, API, tests).

## 3. Innovation and impact
**What is new.**
* **Verification against the chain, not against the provider.** The reader re-hashes every version and asks the TAR contract directly. Even a compromised Registry operator cannot rewrite history unnoticed, and the tamper lab demonstrates this live.
* **A passport that keeps living after the sale.** Every SoH test, import and repair is an anchored, signed version, so the buyer sees a verifiable degradation curve, not a single number.
* **Multi-party authorship on a single-wallet Registry.** Organization TARs publish each actor's device keys, and every event is signed on the actor's own device. The record shows who wrote each line, not only that it existed, and the operator cannot write in anyone's name.
* **Annex XIII access levels without a second database.** Restricted sections are anchored as salted digests. Authorised readers check the disclosed data in their own browser; the public only sees that the section exists and has not changed.
* **Second life as a first-class on-chain event.** DCAPv2 `replace()` freezes the original and links it to its successor, which maps one-to-one onto Art. 77(6).

**Who benefits.** Manufacturers (a compliant passport that stays current), buyers (fair price, safety), honest dealers and workshops (a selling point), banks and insurers (collateral value), regulators and customs (an audit trail they can re-verify), repurposers (a provable first-life history) and recyclers (safe dismantling, verified material recovery). Kosovo gains an EU-compatible battery data trail ahead of aligning with EU rules.

**How impact can be measured.** Share of EV listings with a verified passport; price premium of verified vs. unverified vehicles; batteries routed to second life instead of export as waste; kg of Li/Ni/Co recovered with verified composition; disputes resolved by the anchored record.
