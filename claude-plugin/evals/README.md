# Trigger evals for the `sitecore-fields` skill

Nine cases in the layout `claude plugin eval` reads: five prompts that should load the skill
(`trigger-*`) and four near-misses that should not (`no-trigger-*`). Each has one deterministic
grader of type `tool_used` that counts `Skill` calls for `sitecore-fields` in the run: at least
one for the trigger cases, exactly zero for the others.

```sh
claude plugin eval ./claude-plugin --runs 3 --ablation none
claude plugin eval ./claude-plugin --tag trigger --runs 3 --ablation none
```

These are real, billed model runs (about 3.50 USD for the full suite at three runs). The cases only
allow read-only tools, so nothing is written. `--ablation none` skips the no-plugin baseline arm,
which cannot load the skill and would only add cost.

Do not grade these with an `llm` grader: in the first run a judge model failed 8 of 12 no-trigger
runs although none of them had called the skill.
