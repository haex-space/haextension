# Feature Specification: Apps may have their own colours in haex-ui

**Feature Branch**: `025-ui-app-tokens` · **Created**: 2026-12-25 · **Status**: Draft

**Input**: "Every app should be able to define and use its own colours and tokens." First consumer outside haex-vault: zvg-immo.

## User Scenarios & Testing

1. **Given** an app with its own theme file, **then** the layer's components use its values, light and dark, and the design check reports nothing.
2. **Given** an app without own values, **then** it looks as before.
3. **Given** a host that sends colours, **then** they win for the tokens sent; all other values stay the app's.
4. **Given** an app in another language, **then** it can name the close button of dialog and sheet.
5. **Given** an app that needs an accordion, **then** the layer has one.

## Requirements

- **FR-001**: `DESIGN.md` and `README.md` MUST allow and describe own values and tokens in an app's theme file.
- **FR-002**: Without new props or values nothing MAY change for existing apps.
- **FR-003**: Dialog and sheet content MUST accept `closeLabel` (default `Close`).
- **FR-004**: The layer MUST offer `ShadcnAccordion` with item, trigger and content.

## Success Criteria

- **SC-001**: All tests and the design check pass.

## Assumptions

- Haextensions keep the shared look; own colours are for apps outside haex-vault.
- Fixed English texts of components no consumer asked for (calendar, carousel, sidebar, breadcrumb) stay.
