# Game text for spec 65, Play Together across devices (Dec 11)

Every new or changed word on the Play Together screens. Edit Undo unless it says DM Sans.

## Hosting: the line under the code

| When | Line |
| --- | --- |
| No answer from the room server yet | `GETTING THE ROOM READY…` |
| Ready | `READY. TYPE THIS CODE ON THE OTHER DEVICE.` |
| Lost the room server | `CAN’T REACH THE ROOM SERVER. TRYING AGAIN…` |

## Connecting: the step

| When | Line |
| --- | --- |
| Finding the room | `FINDING THE ROOM…` |
| The room was found | `FOUND IT. CONNECTING…` |
| Still connecting after 6 s | `STILL CONNECTING…` |

## When joining fails (DM Sans, after the red !)

| Why | Line |
| --- | --- |
| `serverDown` (new) | Couldn’t reach the room server. Check that this device is online, then try again. |
| `noPath` with the relay set up (new) | Found the room, but the two devices couldn’t connect. Try again, or try another network. |
| `noPath` without the relay (new) | Found the room, but the two devices couldn’t connect directly, and the relay isn’t set up yet. |
| `unreachable` (changed) | Couldn’t reach the room. Check that this device is online. A VPN or an ad blocker can get in the way too. |
| `noRoom`, `full`, `version` | As today |

## The Details panel

| Thing | Words |
| --- | --- |
| The button | `DETAILS` (and `HIDE DETAILS` when it's open) |
| Row: room server | `ROOM SERVER` · `CONNECTED` / `CONNECTING…` / `CAN’T REACH IT ({error type})` |
| Row: relay | `RELAY` · `SET UP ({n} SERVERS)` / `NOT SET UP` / `COULDN’T GET IT ({why})` |
| Row: relay check | `RELAY CHECK` · the button `TEST`, then `TESTING…`, `WORKS` or `NO ANSWER` |
| Row: ways found | `WAYS FOUND` · `WI-FI {n} · INTERNET {n} · RELAY {n}`, or `—` |
| Row: link | `LINK` · `NEW`, `CHECKING`, `CONNECTED`, `DISCONNECTED`, `FAILED` or `CLOSED`, then `· {KIND}` once linked |
| Row: this device | `THIS DEVICE` · `{PHONE or COMPUTER} · {SYSTEM} {BROWSER}` (for example `PHONE · IPHONE SAFARI`) |
| Row: game | `GAME` · `{build} · PROTOCOL {n}` |
| The copy button | `COPY DETAILS`, then `COPIED` |

## Changed

| Where | Was | Now |
| --- | --- | --- |
| The main menu's Settings → TESTING, the small line | `· Test the connection between two computers.` | `· Test the connection between two devices.` |
