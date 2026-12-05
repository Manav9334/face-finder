# Working with the AI

Tool: Claude Code (Claude Sonnet 5.5).

## Who did what

| Me | The AI |
|---|---|
| Chose Task A and set the goals: simple, lightweight, edge deployable, documented | Wrote the code and the tests |
| Answered its questions on models, deployment, unsure faces and git | Ran the accuracy, speed and face-size measurements |
| Asked for changes after seeing the app: dashboard, single photos, a plainer README | Chose the details of those changes |
| Approved downloads, signed in to GitHub, tried the app and accepted the changes | Drafted the documents, committed and pushed |

## Shared understanding
My first prompt asked for Task A, kept simple, fully documented, lightweight enough to deploy
on edge devices, with a document explaining why each algorithm was chosen. Before building, the
AI asked me about downloads, app style, behaviour when unsure, and git.

## Decisions I made

### 1. Lightweight and edge deployable
- AI suggested: (this was my requirement from the first prompt)
- I decided: small models, CPU only
- Why: it should be able to run on edge devices
- Evidence: excerpt 1

### 2. Which models to download and compare
- AI suggested: download both OpenCV and InsightFace models and compare them
- I decided: OpenCV models only
- Why: I did not state a reason in the chat. AI's note on the effect: fewer downloads and
  dependencies, in line with decision 1
- Evidence: excerpt 2. Cost of this choice: InsightFace was never measured.

### 3. Must run on the company's system
- AI suggested: a local web page or a desktop window
- I decided: whatever it is, it must be easy to deploy on the company's own system
- Result: one-click `run.bat`, two packages, models inside the repo (the web page was then the AI's pick)
- Evidence: excerpt 2

### 4. What to show when unsure
- AI suggested: say "unknown" (its recommended option)
- I decided: show "maybe", with the closest name
- Why: I did not state a reason in the chat. AI's note on the effect: borderline faces go to
  a person to check instead of being silently named or dropped
- Evidence: excerpt 2; thresholds in RESEARCH.md

### 5. Commit every step
- AI suggested: commit after each real step
- I decided: yes
- Why: the company looks at GitHub history
- Evidence: excerpt 2, `git log`

### 6. An interactive dashboard
- AI had built: one screen with the photo and a result list
- I decided: make it a more interactive dashboard
- Result: the AI chose the features (filter tiles, side-by-side comparison, confirm/reject, "not seen" list, search, zoom)
- Evidence: excerpt 4, `git log`

### 7. Folder or single photos
- AI had built: people could only be added by opening a folder
- I decided: allow single photos as well as a folder, whichever is needed
- Result: "Add photos" was built next to "Open folder"
- Later: after using it, I asked to remove it and keep only the folder, which is what the brief asks
- Evidence: excerpt 5, `git log`

## AI choices I accepted

### 8. int8 model instead of the full one
- AI measured both: 97.1% vs 97.9% recognised at 0.44; 10 MB vs 37 MB; int8 not faster here.
- Chosen for size, in line with decision 1.

### 9. No mirror-image trick
- AI first wrote the code with it, measured almost no gain for twice the work, and removed it.

### 10. No web framework
- Python's built-in server instead of FastAPI or Flask, to keep installation small.

## Chat excerpts (copied from the real chat)

The quoted lines are exactly as typed. Each "In short" line is a formal restatement added
afterwards, not part of the chat.

### Excerpt 1: first prompt
Restated more formally (written afterwards, not part of the chat): I have selected Option A from the assignment provided by the company. Using the attached PDF as the primary reference, develop a complete, practical, and well-documented solution that addresses all the specified requirements. Keep the implementation simple, modular, efficient, and easy to understand, avoiding unnecessary complexity and dependencies. Give priority to lightweight algorithms and models that require minimal computational resources, memory, and processing time, making the solution suitable for deployment on resource-constrained edge devices.

> me: hey i have to make an assingment for the company according to which they select me for
> interview i select option A i attach the pdf file share by the company make it simple make
> every thing documented and and try to make it lightweight so that it is edge deployble and
> also make one doc in which explain everthing why you chose this alsgo or any thing

### Excerpt 2: answers to the AI's questions
In short: I limited the downloads to the OpenCV models, required easy deployment on the company's system, chose a "maybe" result for uncertain faces and asked for a commit at every step.

> AI: OK to download [...] InsightFace buffalo_s models [...] to compare against [...]?
> me: OpenCV models only
>
> AI: Who uses the app and how should it look?
> me: company will check in his system so make it deployble
>
> AI: When the app is unsure about a face, what should it prefer?
> me: Show 'maybe'
>
> AI: Should I create a git repo [...] and commit after each real step?
> me: yes commit everstep if you want my github id i can give you

### Excerpt 3: allowing the diagram tool
> AI: May I download [archify] into a temporary folder, review its instructions, and run it?
> me: Yes, download it

### Excerpt 4: after seeing the first version
In short: I asked for the interface to be developed into a more interactive dashboard.

> me: ok make it more intractive dashboard

### Excerpt 5: choosing how to add people
In short: I asked that people can be added from individual photos as well as from a folder, and that the changes be pushed to Git.

> me: some changes in ui do not want to select folder can select single image and folder both
> whatever reqired and then push the changes on git

### Excerpt 6: going back to folder only
In short: I asked to remove single photo adding and keep only the folder option.

> me: ok one more change remove the add single photo part take only folder part

## Full chat history
See [chat-history/](chat-history/).
