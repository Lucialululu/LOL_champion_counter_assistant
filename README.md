<a id="top"></a>

<div align="center">
  <img src="./docs/img/banner.webp" alt="Counterpick: Jinx, Yasuo, Ahri, Darius and Thresh standing in front of the giant title, with black goo running behind them" width="100%"/>
</div>

# <img src="./web/public/favicon.svg" alt="" width="34" align="top"/> Counterpick

**Type in the enemy draft. See who beats it.**
A League of Legends counter assistant, built on match data you collect yourself with the Riot API. Use it as a website or in your terminal.

![Python 3.13+](https://img.shields.io/badge/Python-3.13%2B-61da93?style=flat-square&logo=python&logoColor=white&labelColor=101010)
![pandas](https://img.shields.io/badge/pandas-scoring-ffa646?style=flat-square&logo=pandas&logoColor=white&labelColor=101010)
![Vite](https://img.shields.io/badge/Vite-web%20app-f897e4?style=flat-square&logo=vite&logoColor=white&labelColor=101010)
![GSAP](https://img.shields.io/badge/GSAP-animation-61da93?style=flat-square&logo=greensock&logoColor=white&labelColor=101010)
![WebGL](https://img.shields.io/badge/WebGL-goo%20cursor-ffa646?style=flat-square&logo=webgl&logoColor=white&labelColor=101010)
![Vercel](https://img.shields.io/badge/Vercel-ready-f897e4?style=flat-square&logo=vercel&logoColor=white&labelColor=101010)

**[Quick start](#quick-start)** · [Look around](#look-around) · [In the terminal](#in-the-terminal) · [How it works](#how-it-works) · [The score](#the-score) · [The data](#the-data) · [Deploy](#deploy) · [Development](#development)

<div align="center">
  <img src="./docs/img/demo.webp" alt="Typing three enemy champions, choosing Support, and browsing the suggested counters" width="100%"/>
</div>

<div align="center">

| **173 champions** | **5 roles** | **Up to 8 picks** | **Your own data** |
|:---:|:---:|:---:|:---:|
| each with its own art and colour | top, jungle, mid, bot, support | ranked, with win rates and game counts | from any region and rank you choose |

</div>

> [!NOTE]
> This repository contains no match data, because of Riot's API policies. You collect your own first, which takes a free API key and some patience. See [The data](#the-data).

## Quick start

You need [Python](https://www.python.org) 3.13 or newer, [uv](https://docs.astral.sh/uv/), and [Node](https://nodejs.org) 22.12 or newer.

**1. Get it**

```sh
git clone https://github.com/Lucialululu/LOL_champion_counter_assistant.git
cd LOL_champion_counter_assistant
uv sync
```

**2. Collect match data** by following [The data](#the-data). You end up with `data/matchups_aggregated_1000.csv`.

**3. Start the website**

```sh
cd web
npm install
npm run data
npm run dev
```

Open the address it prints, normally <http://localhost:5173>.

## Look around

<table>
  <tr>
    <td width="50%"><img src="./docs/img/home.webp" alt="The home page, with Jinx in front of the title and black goo turning the letters pink"/></td>
    <td width="50%"><img src="./docs/img/draft.webp" alt="Five enemy champions lined up on the stage above the draft form"/></td>
  </tr>
  <tr>
    <td><b>Start typing.</b> Anything you type goes to the enemy field. Black goo follows your mouse and flips the letters it covers.</td>
    <td><b>Fill the draft.</b> Every enemy drops onto the stage, and the page takes on the latest one's colour.</td>
  </tr>
  <tr>
    <td><img src="./docs/img/results.webp" alt="Eight support picks with win rates and game counts, and Leona shown large beside them"/></td>
    <td><img src="./docs/img/phone.webp" alt="The home page and the results on a phone"/></td>
  </tr>
  <tr>
    <td><b>Compare the picks.</b> Win rates and game counts sit on every row. Point at a name for its full record.</td>
    <td><b>On your phone too.</b> The same app, laid out for a small screen.</td>
  </tr>
</table>

| To | Do this |
|---|---|
| Add a champion | type part of the name, then press Enter or Tab |
| Add several at once | paste `nami, ahri, garen,` with a comma after each name |
| Remove the last one | Backspace in an empty field |
| Share a result | copy the address; the draft is saved in it |

If your system asks for reduced motion, the goo, the magnetic buttons and the loading animation are turned off.

<div align="right"><a href="#top">Back to top ↑</a></div>

## In the terminal

The original version needs no website:

```sh
uv run python main.py
```

```text
Enter your role [top, jgl, mid, bot, supp]: supp
Enter enemy champions (comma separated): nami, ahri, garen, lucian, ivern

--- RESULTS ---

Your most probable lane opponent: Nami

Best picks:

Blitzcrank      | Score: 3.75
Leona           | Score: 2.71
Sona            | Score: 1.92
Akali           | Score: 1.47
Aurelionsol     | Score: 1.37
```

> [!IMPORTANT]
> Write names without spaces or punctuation here: `masteryi`, `kaisa`. Wukong is `monkeyking`, the name Riot uses in its data.

The website uses the same scores, with two differences. It leaves out champions that either team has already picked, and it only suggests champions with at least 10 recorded games in your role.

## How it works

```mermaid
flowchart LR
  A([Riot API]) --> B[Notebook<br/>collects ranked matches]
  B --> C[(CSV<br/>win rate and games<br/>per matchup and role)]
  C --> D[Terminal app]
  C --> E[npm run data]
  E --> F[Website function<br/>scores your draft]
  F --> G([Your picks])
  D --> G
```

- **It guesses your lane opponent.** That is the enemy whose most-played role is the same as yours. Their matchup counts three times.
- **It scores against the whole team.** A pick's score is added up over every enemy you enter.
- **It falls back when data is thin.** If an enemy has no matchup in your role with 5 or more games, it uses their matchups from every lane.
- **Your own team only rules out champions.** The data has lane matchups but no teammates, so it can't measure synergy.

## The score

$$
\text{score} = (\text{winrate} - 0.5) \cdot \sqrt{\text{games}}
$$

A score is positive only when the win rate is above 50%, and it grows with the number of games, so well-tested counters rise to the top. For example, a 65% win rate over 280 games:

$$
(0.65 - 0.5) \cdot \sqrt{280} \approx 0.15 \cdot 16.7 \approx 2.5
$$

A negative score means the champion loses that matchup more often than it wins.

<div align="right"><a href="#top">Back to top ↑</a></div>

## The data

**1. Get an API key.** Sign in to the [Riot Developer Portal](https://developer.riotgames.com/) with your Riot account and generate a key.

**2. Save it** in a file called `.env` in the main folder:

```python
MY_API_KEY = "your_api_key_here"
```

**3. Make a folder** called `data` in the main folder.

**4. Run [`data_retriever.ipynb`](data_retriever.ipynb).** It collects ranked games from Emerald I players on EU West. You can change the region, rank, and number of players and matches in the notebook.

> [!WARNING]
> Before you save, skip the line `matchups = matchups[matchups["games"] >= 10]`. It is there for testing, and it removes nearly every matchup.

1,000 players with 3 matches each took about 2 hours, because of Riot's rate limits. More games give more reliable picks. With that amount, many matchups have only a few games, so check the game counts.

> [!CAUTION]
> Keep your API key private, and do not publish the match data you collect. Git ignores both `.env` and `data/`.

## Deploy

The website runs on [Vercel](https://vercel.com). Deploy from your own computer, because the match data is not in Git:

```sh
cd web
npx vercel          # a preview
npx vercel --prod   # live
```

The data file stays on the server. Visitors only get the picks and records for the draft they enter. There is more in [`web/README.md`](web/README.md).

> [!IMPORTANT]
> Riot asks for public apps to be registered in its Developer Portal. Do that before you share the link.

## Development

```sh
cd web
npm run dev      # the website and its API, on this computer
npm test         # checks the website's scores against the Python ones
npm run build
npm run images   # rebuilds the champion art from data/champs
```

| Folder | What is in it |
|---|---|
| [`logic/`](logic/) | the scoring, in Python |
| [`app/`](app/) | the terminal version |
| [`web/src/`](web/src/) | the website: GSAP motion, goo cursor, magnetic buttons |
| [`web/api/`](web/api/) and [`web/lib/`](web/lib/) | the server function, and the scoring in JavaScript |
| [`web/scripts/`](web/scripts/) | turn the CSV and the full-size art into web files |

## Credits

The look owes a lot to [Buttermax](https://buttermax.net); none of their code or assets are used. Champion renders come from the [League of Legends Wiki](https://wiki.leagueoflegends.com/en-us/Category:Champion_renders), and icons from Riot's Data Dragon.

Counterpick isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

<div align="right"><a href="#top">Back to top ↑</a></div>
