# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- GitHub Pages workflow checkout explicitly targets `main`, fetches full history, and uses current Node.js/Actions runtimes.

## [1.0.0] - 2026-12-22

### Added

- Initial public application release.
- Static German recipe selector and shopping-list app.
- Markdown repository parsing and browser upload/paste.
- GitHub Pages build/deployment workflow.
- Markdown recipe build pipeline for the included recipe collection.
- Hashtag-based shopping-list categories.
- Recipe batch selection, pantry checkboxes, amount overrides, Reset, copy, and print.
- Browser `localStorage` for uploaded recipes and app state.
- URL hash sharing for recipe selections.
- Recipe HTML view and numbered recipe provenance.
- Supported unit/cup conversion handling and parser warnings.

### Changed

- Recipe titles use explicit front matter or usable non-structural headings, otherwise filenames.
- Shopping ingredients are sorted alphabetically.
- Copied and printed lists lead with selected recipes and group categories once.

### Fixed

- Unit normalization, shopping-list rendering, and recipe-title edge cases found during initial development.

[Unreleased]: https://github.com/t-pi/xcookies_x/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/t-pi/xcookies_x/releases/tag/v1.0.0
