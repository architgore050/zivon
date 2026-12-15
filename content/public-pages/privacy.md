---
title: Privacy & data summary — Zivon
lang: en
source_path: frontend/privacy/index.html
canonical: /privacy/
description: Plain-language summary of what Zivon stores on your device and servers,
  retention limits, and how to clear your data.
---

Privacy · Field Notes

# Privacy & data summary

Private by default. No accounts yet, no raw audio kept, and you can erase everything from this device anytime.

[← Back to courses](/)

## Consent, in one line.

Consent status: no consent record on this device.

The voice tutor is not part of the public lesson page yet. When it is, the microphone stays off until you grant consent on this device; declining leaves reading, simulations and checks usable.

## What is stored, and for how long.

| Data class | What is collected | What is never collected | Retention |
| --- | --- | --- | --- |
| Voice audio | Streamed transiently to Gnani Prisma STT only while you press the mic | Raw voice recordings are never stored on Zivon servers or disk | 0 days (transient buffer only) |
| Voice transcripts & typed doubts | Short text of your Physics doubt and the tutor's answer | Personal names, phone numbers, emails, or off-topic chat | 7 days server TTL; cleared on page close or wipe |
| Session coverage memory | Block IDs viewed or checked during your current study sitting | No behavioural profiling, difficulty score, or cross-session tracking | 24 hours idle TTL; clearable anytime |
| Consent & device preferences | Random device pseudonym (UUIDv4), language choice, consent timestamp | No login account yet, no hardware fingerprint, no third-party cookies | Until you press Clear my data |
| Read-aloud narration | Static pre-generated lesson audio fetched per paragraph | Zero student speech or personal data sent | Static course asset |
| Interaction telemetry (consent only) | Anonymous event names, block IDs, coarse value buckets, device pseudonym — and only after voice consent is granted | No free text, no transcripts, no raw audio, no quiz option text, no behavioural profile; nothing is queued before consent | 90 days (usage/telemetry class) |

Accounts do not exist yet. When they arrive, they will be optional, private by default, and this table will name what changes before anyone signs up.

## Clear this device's data.

This clears local preferences, consent and the device pseudonym, and asks the server to delete any transcript tied to that pseudonym. If the server cannot be reached, the page says so and keeps the local data so you can retry; it never claims a deletion that did not happen.

[button: Clear my data]

Erase all Zivon data for this device?

This clears your local preferences, consent record, and requests immediate server-side deletion of any session or transcript records tied to this device pseudonym.

[button: Confirm erase]

[button: Cancel]



## Questions or a correction.

Use the [contact page](/contact/). Do not send a child's name, phone number, school, or a screenshot with personal details. A monitored privacy mailbox is not published yet; the public issue tracker is the contact channel for now.

Last checked 16 November 2026.
