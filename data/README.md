# Reference data

Used from M1 onward. The app reads these files; it never asks the model to guess them.

| File | What it holds |
| --- | --- |
| `india-travel-times.json` | Typical road distance and car, train and flight times between popular places (used by the chat's `getTravelTime` tool) |
| `india-fares.json` | Typical one-way fares: car or taxi per km (per vehicle), train 3AC per km (per person), flight by distance band (per person). Used by the Trip budget |
| `india-seasons.json` | Month-by-month seasons and best times to visit for about 20 regions (used by the trip planner's season agent) |

`india-travel-times.json` is a **draft – please verify**: the numbers are typical estimates and should be checked before relying on them. Each route works in both directions; `aliases` maps old or other names (Bangalore, Mysore) to the names used in `routes`; `null` means no sensible option (no station, airport or direct flight). The app checks the file's shape with Zod when it loads.

`india-fares.json` is a **draft – please verify** too: rough typical prices, not live fares. The app checks its shape with Zod when it loads.

`india-seasons.json` is also a **draft – please verify**: each region lists the place names it `matches`, a condition for each month (hot, pleasant, cold, monsoon or mixed), its best months and short notes. The app checks its shape with Zod when it loads.
