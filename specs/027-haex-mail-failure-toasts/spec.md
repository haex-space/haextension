# Feature Specification: haex-mail — failures are shown

**Feature Branch**: `feat/mail-error-toasts`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "I want to see an error toast when moving messages does not work or anything else goes wrong."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See that a rule or a move failed (Priority: P1)

A person has a rule that moves mail to the trash. The server refuses the move, or the account has no such folder. Today the mail just stays in the inbox. Now a message says what failed, for which account and why.

**Why this priority**: A silent failure looks like a rule that does not work.

**Independent Test**: Let the server refuse a move, or use a rule whose target folder is gone, and refresh.

**Acceptance Scenarios**:

1. **Given** a matching new mail, **When** the server refuses the move of a rule, **Then** an error names the account and the reason.
2. **Given** a rule whose target folder is missing, **When** it matches new mail, **Then** an error names the rule and the account, once and not per mail.
3. **Given** a manual move that did not go through yet, **When** it is tried again later, **Then** an error says so with the reason.

### User Story 2 - See any other failure (Priority: P2)

Work in the background (refresh, new-mail watch, marking as read, storing a message) and errors no code expected are shown too.

**Independent Test**: Take the mail server away and wait for the background refresh.

**Acceptance Scenarios**:

1. **Given** an unreachable server, **When** several background refreshes fail for the same reason, **Then** the error shows once, not every 90 seconds.

### Edge Cases

- The device is offline: queued moves wait without an error, as before.
- The host cannot show the notification about a broken login: the error shows inside haex-mail.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every failure of rules, moves, refreshes, the new-mail watch, marking as read, local storage, inline images, removing the password item and opening a mail link MUST be shown as an error with its reason.
- **FR-002**: A rule skipped because its target folder is missing MUST be shown.
- **FR-003**: The same background error MUST NOT show more than once in ten minutes.
- **FR-004**: An error no code handled MUST be shown.
- **FR-005**: The texts MUST exist in German and English.

## Success Criteria *(mandatory)*

- **SC-001**: No failure of a rule or a move goes unnoticed while haex-mail is open.
- **SC-002**: A server outage of one hour shows each distinct error at most seven times.

## Assumptions

- Failures of agent tools go to the agent, not to the person. The setup of the agent tools stays in the console.
