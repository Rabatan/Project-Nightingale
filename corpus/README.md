# Test corpus

The daily agent and humans add test cases here. `npm run eval` scores the engine on all of it.

| Folder | What it holds | Who may edit |
|---|---|---|
| `frozen/` | Hand-checked cases. The ground truth. | Humans only. The agent must never change or delete these. |
| `growing/` | Cases the agent adds, one file per day (`YYYY-MM-DD.jsonl`). | The agent adds new files; never rewrites old ones. |
| `clean/` | Correct writing in many styles and dialects. Every flag here is a false alarm. | Agent may add files; never edits existing ones. |

## Case format (`.jsonl`, one JSON object per line)

```json
{"text": "He go to school.", "expect": [{"original": "go", "fix": "goes"}], "tags": ["agreement"]}
```

- `expect`: the mistakes that must be flagged. `fix` is the replacement that must be offered
  (anywhere in the list). Leave `fix` out when flagging alone is enough.
- `tags`: what the case covers: dialect (`en-GB`, `en-IN`, `en-PK`…), error type, style (`texting`, `formal`…).
- A case with `"expect": []` means the text is correct and nothing should be flagged.

## Scores

- **Recall**: share of expected mistakes that were caught with the right fix.
- **False alarms**: flags on clean text, per 1,000 words. Lower is better.

`bench/baseline.json` stores the best scores so far. A change is accepted only if recall
doesn't drop and false alarms don't rise.
