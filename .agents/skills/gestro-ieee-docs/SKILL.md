---
name: gestro-ieee-docs
description: >-
  Guides authoring, updating, and auditing Gestrô technical documentation in en-US Markdown
  with verified IEEE bibliographic references and Dev-Docs-QA traceability. Use whenever creating
  or editing files under docs/, ADRs, requirements, architecture specs, or design specifications.
---

# Gestrô IEEE Technical Documentation Workflow

Use this skill to ensure every document under `docs/` meets Gestrô Labz standards for clarity,
coherence, cohesion, bibliographic rigor, and synchronization with code and QA.

## Workflow Steps

1. **Confirm Document Scope & Traceability IDs**
   - Identify impacted identifiers: Requirements (`REQ-F-*`, `REQ-NF-*`), Bounded Contexts (`BC-*`), Architecture Decisions (`ADR-XXXX`), and Test Suites (`TST-*`).
   - Check `docs/README.md` to confirm whether existing documents require updates before creating new files.

2. **Verify Sources Before Citing**
   - Consult [IEEE Reference Guide](./references/ieee-reference-guide.md) for formatting rules and the approved baseline bibliography.
   - Verify the latest official edition, publication date, and authoritative URL/DOI of any newly introduced standard or technical reference before inserting it.
   - Reject unverified blogs, outdated standard editions, or secondary summaries when a primary specification exists.

3. **Author Clear, Cohesive `en-US` Markdown**
   - Include a metadata header block (`Document ID`, `Version`, `Status`, `Last Synced Stage`, `Owners`).
   - Cite references inline in numerical order of first appearance (`[1]`, `[2]`, `[1], [3]`, `[1]–[4]`).
   - Use Mermaid diagrams (`flowchart`, `erDiagram`, `sequenceDiagram`, `stateDiagram-v2`) with quoted node labels when parentheses or special characters are present, and avoid HTML tags in labels.
   - Close every document with a numbered `## References` section formatted strictly per the IEEE Reference Guide.

4. **Validation Checklist**
   - All inline citation numbers `[n]` exist in `## References` and appear sequentially on first appearance.
   - Zero broken relative links within `docs/`.
   - Code examples, schema names, and file paths use `en-US` identifiers matching the repository structure.
   - `docs/README.md` index and traceability matrix are updated.
