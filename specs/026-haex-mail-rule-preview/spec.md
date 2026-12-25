# Feature Specification: haex-mail — preview of what a rule matches

**Feature Branch**: `feat/mail-rule-preview`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Show in the rule dialog how many of the latest inbox messages the rule would match, and repair the dialog layout (the remove button sticks out, there is a horizontal scrollbar)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See whether a rule matches anything (Priority: P1)

A person writes a rule against a flood of notification mails. The subject text names the wrong project, so the rule matches nothing, and today nothing says so. While they edit the conditions, the dialog tells them how many of the latest inbox messages the rule matches.

**Why this priority**: A rule that silently matches nothing looks like a broken app.

**Independent Test**: Open the dialog with cached mail, change a condition, and compare the number with the messages in the inbox.

**Acceptance Scenarios**:

1. **Given** 50 latest inbox messages of which 12 come from one sender, **When** the only condition names that sender, **Then** the dialog says the rule matches 12 of the latest 50.
2. **Given** that rule, **When** a second condition is added that none of the messages meets, **Then** the dialog says 0 of the latest 50, without saving.
3. **Given** a rule for all accounts, **When** the person limits it to one account, **Then** the number refers to the latest messages of that account only.

---

### User Story 2 - A dialog that fits (Priority: P2)

A person edits the conditions of a rule. Every control of a condition row, including the button that removes it, lies inside the dialog.

**Why this priority**: The dialog works without it, but the remove button is partly hidden.

**Independent Test**: Open the dialog in a wide and in a narrow window and look for a horizontal scrollbar.

**Acceptance Scenarios**:

1. **Given** a rule with two text conditions, **When** the dialog is open in a wide or a phone-sized window, **Then** nothing sticks out sideways and there is no horizontal scrollbar.

### Edge Cases

- A text condition is still empty: no number is shown, because an empty text would match everything.
- No inbox message is known yet: no number is shown.
- The rule is switched off: the number still says what it would match.
- The account is changed twice quickly: the number belongs to the last choice.
- The messages cannot be read: no number is shown, and the rule can still be saved.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The rule dialog MUST show how many of the latest inbox messages meet all conditions, and how many messages were looked at.
- **FR-002**: The number MUST follow every change of a condition or the account without saving.
- **FR-003**: The number MUST use the same matching as the rule itself.
- **FR-004**: The dialog MUST look at no more than the 50 latest inbox messages of the accounts the rule covers.
- **FR-005**: The preview MUST NOT change, move or fetch any message.
- **FR-006**: The dialog MUST show no number while a text condition is empty or no message is known.
- **FR-007**: The controls of a condition row MUST stay inside the dialog at every supported window width, and the text of a condition MUST stay readable on a phone.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A person sees that a rule matches nothing before saving it.
- **SC-002**: The number changes with the typed text without a noticeable delay.
- **SC-003**: The dialog has no horizontal scrollbar at 360 px and at 1280 px window width.

## Assumptions

- The messages already stored on the device are recent enough; the preview does not ask the mail server.
- "Apply to existing" stays as it is: it looks at up to 1000 messages, so it can touch more messages than the preview counted.
- Listing the matching messages, "any condition" and "does not contain" are out of scope.
