# My AI Usage

## Which AI tools I used

I used one AI tool for this project: **Claude Code** (Anthropic's CLI/VS Code coding agent, running the Claude Opus model). I did not use Copilot, ChatGPT or Gemini. The full conversation is included in the [`prompts/`](prompts/) folder, exactly as the tool saved it.

## How I used it

I gave Claude Code the assessment PDF and asked it to complete the kata. In practice that meant it did most of the hands-on work, under my direction:

- **Planning and architecture:** it chose the stack and the layered structure (routes → services → repositories), and decided details like storing prices in cents, using an injectable clock, and using SQLite's built-in driver so nothing native has to be compiled.
- **Tests first:** for each backend feature it wrote the failing test file, I could see it fail, it was committed as a "(red)" commit, and then it wrote the implementation as a "(green)" commit. It did the same for the frontend rules, API client, components and pages.
- **Implementation:** it wrote the Express API, SQL, validation, the React components, and the Tailwind styling and layout.
- **Debugging:** it fixed problems found along the way, for example mangled backslash escaping in the SQL `LIKE` code (switched to a different escape character), a TypeScript setting that rejected parameter properties, and an admin header that showed "Administrator" twice.
- **Verification:** it ran the app in headless Chrome, clicked through every flow (register, book, search, cancel, admin create/edit/add-seats, duplicate-code error, mobile layout), and captured the screenshots in the README.
- **Git and docs:** it made the commits, with the AI co-author trailer on every one, created the GitHub repository, and drafted the README.

My own part was setting the goal, choosing options when asked (public repo plus a bundle, logging in to GitHub), looking over the results and screenshots, and deciding what to submit. I did not hand-write the application code, so I want to be upfront that nearly all of the code and tests are AI-generated.

## Reflection

AI made this far faster than I could have done alone. The full-stack scope (API, database, auth, tests, a polished responsive UI, and documentation) is a lot for one assessment, and the agent handled the boilerplate and the repetitive parts quickly. What I valued most was how well it fits TDD. Having the tests written and failing before the code, then watching them go green, gave me a clear way to check that each business rule from the brief was really covered (seat counts, no booking past events, cancellation rules, unique codes).

The risks are real, though. Because I did not write the code myself, my understanding is only as deep as the time I spend reading it, so I need to read it and be able to explain it in the interview rather than trust it blindly. The AI also makes mistakes: it produced broken escaping and a few type errors that only showed up when the tests or compiler ran. Tests it writes for its own code can share its blind spots, so passing tests are not proof of correctness. I treated the running app and the real browser walkthrough as an independent check for that reason. Finally, I learned that the quality of the result depends on clear requirements; the assessment's explicit business rules made it much easier to get this right than a vague brief would have.

If I did it again I would write more of the test cases myself and review each commit as it happens, so I stay closer to the design.
