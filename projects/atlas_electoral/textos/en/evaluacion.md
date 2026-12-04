<!--
English version of textos/evaluacion.md (the Evaluación tab, #evaluacion). Same parts, {vars}, [[slots]] and ids as the
Spanish file: pipeline/check_textos_en.py compares them. Probabilities in [0, 1], no natural frequencies, as in Spanish.
The province-by-province comparison with El País is NOT here: it is private (textos/_balance.md, localhost only).
Written by Claude on 4 Dec 2026 from the Spanish text of 3 Dec 2026. How to write: textos/README.md.
-->
# Evaluation of 29N

[sub] Evaluation of the forecast frozen on 23 November against the provisional count ({escrutado} % counted): polls, El País, our models and every seat.

[nota] Based on the provisional count; it will be revised with the final one. Every table with a single header row sorts when a column is clicked.

[[índice]]

## In short {#llano | In short}

<ul class="bal-lista">
<li><b>The national vote came out well.</b> Of every 100 votes, the forecast put about 2 on the wrong list. The average of the polls got a little over 3 wrong.</li>
<li><b>So did the majority.</b> We gave PP and Vox an absolute majority in 86 of every 100 simulations, and they got it.</li>
<li><b>The seats, so-so.</b> About 10 of 350 went to a list other than the one forecast, the same as in the El País forecast.</li>
<li><b>The largest miss was Vox:</b> we gave it more seats than it won, like almost every poll.</li>
<li><b>The avoidable miss was Andalusia:</b> Adelante Andalucía had no line of its own in the model and won four seats.</li>
<li><b>The "safe" seats were nearly all safe:</b> 2 of 206 failed, in Las Palmas and Melilla.</li>
</ul>

[nota] The rest of the page is written for readers who want the statistical detail: probabilities between 0 and 1 and the error measures defined below.

## Notation {#notacion | Notation}

<ul class="bal-lista">
<li><b>Error.</b> Forecast minus count. Vote, in percentage points (pp) of the valid vote; the point forecast is the median.</li>
<li><b>LH.</b> Loosemore-Hanby index: LH = ½ Σ<sub>k</sub> |e<sub>k</sub>|, with k over PP, PSOE, Vox, Frente Amplio (FA) and the rest as one category. For votes it is in pp; for seats, in seats out of 350. "Twelve lists" also separates ERC, Junts, Bildu, PNV, BNG, CC, Podemos and SALF.</li>
<li><b>p.</b> Probability, in [0, 1], that a model assigns to an event: the k-th seat of a list in a province, or a majority. Central allocation of a province: the seats with p ≥ 0.5.</li>
<li><b>Interval.</b> The 90 % one, quantiles 0.05 and 0.95 of the simulations.</li>
<li><b>Brier and log-loss.</b> Mean of (p − y)² and of −log p(y) over the {n_opciones} seat options, with y ∈ {0, 1}; log-loss with p clipped to [10⁻⁴, 1].</li>
</ul>

## What we got right {#aciertos | What we got right}

<ul class="bal-lista">
<li><b>National vote:</b> LH = {mal_voto} pp, against {mal_casas} on average for the {n_casas} pollsters. Rank {puesto} of {n_filas}.</li>
<li><b>Majority:</b> P(PP + Vox ≥ 176) was {p_ppvox}; El País, {p_ppvox_ep}. It happened: {ppvox} seats.</li>
<li><b>National seats:</b> LH with twelve lists = {mal_esc}; El País, {mal_esc_ep}. Ten of twelve lists inside the interval; outside, BNG and CC.</li>
<li><b>Calibration:</b> for 0.25 ≤ p ≤ 0.99 the seats that happened are close to the expected number.</li>
<li><b>First party:</b> right in {prim_ok} of 52 provinces.</li>
<li><b>Combination:</b> the mix of models matches its best component.</li>
</ul>

### Majorities {#mayorias}

[[mayorias]]

All six real totals fall inside the 90 % interval. P(PP gets most votes) = {p_pp_mv}, and it happened.

### First party by province {#primero}

[[g_primero]]

Right in {prim_ok} of 52. The sum of p, which is the expected number of hits, was {prim_esp}: here the model erred on the cautious side, the opposite of the seat tail. The five misses are Cáceres, Melilla, Navarra, Santa Cruz de Tenerife and Sevilla; all but Melilla with p < 0.8.

::: plegable "The 52 provinces"
[[primero]]
:::

### Calibration seat by seat {#opciones}

[sub] {n_opciones} seat options (province, list, k) with p ≥ 0.01 in some model or that happened.

[[g_calibracion]]

[nota] Reliability diagram. Each dot groups the options in one bin of p; on the diagonal, perfect calibration. The grey bar is the 90 % binomial interval for the observed frequency if p were correct.

[[calibracion]]

Between 0.01 and 0.99 the thirteen models are calibrated: in each class the number that happened is close to the expected one. They fail for p < 0.01, where the expected value is 0 and between 5 and 7 happened. They are the same events in all of them: the 4 seats of Adelante Andalucía, CC in Las Palmas, PSOE in Melilla and the second BNG seat in A Coruña.

### Tactical vote {#util}

[sub] The "Your vote" tab said, for each province and bloc, which list to vote for in order to add a seat to the bloc. It is compared with what would have been optimal given the count.

Before: g = P(1,000 more votes for the list give it a seat that another bloc loses), in the simulations. After: with the real votes, the minimum extra votes with which each list of the bloc wins a seat at the expense of another bloc (D'Hondt, 3 % threshold). The best real option is the one that needs fewest.

[[util_resumen]]

The recommendation matches the best real option in {util_izq} of {util_izq_n} provinces for the left and in {util_der} of {util_der_n} for the right. Where it mattered, that is, where the best option ended 10,000 votes or fewer from a seat, it matches in {util_cerca} of {util_cerca_n}. The disagreements are in provinces where no list of the bloc was near a seat and the order among them says little. In {util_aa} provinces the best real option for the left was Adelante Andalucía, which the tab did not offer.

::: plegable "Province by province"
"Inside the bloc": the recommended list would have won the seat at the expense of another list of the same bloc.

[[util]]
:::

[nota] This is a check of consistency, not of effect: nobody knows how many people followed the tab, and had many done so the optimum would have changed.

### Senate {#senado}

[sub] Elected senators, with {sn_esc} % counted. The forecast simulated candidate by candidate from the provincial simulations for Congress.

[[senado]]

Every total falls inside the interval, with PP in the upper part and PSOE in the lower: the same sign as in Congress, amplified by the majoritarian system. With its {sn_des} appointed senators PP reaches {sn_pp}, above the absolute majority ({sn_umbral}); we gave it P = {sn_p}. The intervals were very wide, of the order of 60 senators, because almost every constituency is decided 3 to 1 according to who comes first.

By constituency, the modal allocation was right in {sn_ok} of {sn_n}, with {sn_esp} expected. The real allocation was always among the three we published. The miss with high p is Melilla (0.993), the usual one. There were several 2 and 2 splits, which the model rated as unlikely.

::: plegable "Constituency by constituency"
[[senado_circs]]
:::

[nota] {sn_n} of {sn_tot} evaluated: the island constituencies are missing, since the capture kept only the provincial total for them.

## What we got wrong {#fallos | What we got wrong}

<ul class="bal-lista">
<li><b>Seats by province:</b> adding the LH of the 52 provinces, {n_inv} seats.</li>
<li><b>Common error:</b> the pollster average has e(PP) = {sesgo_pp} and e(Vox) = {sesgo_vox}. Ours and El País's have the same sign.</li>
<li><b>Tail:</b> of {seguros} options with p > 0.99, 2 failed, and 7 happened with p < 0.01. The central probabilities are well calibrated; the extreme ones are not.</li>
</ul>

### By cause {#causas}

[sub] LH added over the 52 provinces: {n_inv} seats.

[[causas]]

Vox is the first cause: adding central allocations we gave it {vox_prev} seats and it won {vox_real2}. "Toss-up" seats are options with p between 0.35 and 0.70: missing half of them is what is expected. The rest are specification errors, each with a name.

::: plegable "One by one"
Each row is a seat of the central allocation that did not happen, or one that happened and was not in it. There are two rows per unit of LH. The cause is assigned by fixed rules, in order: Melilla; Andalusia if Adelante Andalucía or FA is involved; Las Palmas; BNG and CC; PSOE in Catalonia; FA; Vox; the rest, "toss-up".

[[inventario]]
:::

### Every seat, in a jar {#botes}

[sub] One jar per seat option with p ≥ 0.05 or that happened, in the colour of its list. The level is the p the published forecast gave it. The dot on top means the seat happened.

<div class="bal-ley-b"><span><span class="bal-bote ok" style="--c:#888;--p:95%"><i></i></span>full with a dot: forecast and happened</span><span><span class="bal-bote" style="--c:#888;--p:8%"><i></i></span>nearly empty, no dot: ruled out and did not happen</span><span><span class="bal-bote mal" style="--c:#888;--p:80%"><i></i></span>frame: p ≥ 0.5 and did not happen</span><span><span class="bal-bote ok mal" style="--c:#888;--p:20%"><i></i></span>frame: p &lt; 0.5 and happened</span></div>

[[g_botes]]

[nota] Beside the name of the province, its seat LH when not zero. A calibrated model leaves half-full jars with and without a dot in similar proportion; what should not appear is full jars without a dot or empty ones with a dot.

::: plegable "The full list"
In bold, p > 0.99 that did not happen or p < 0.01 that happened.

[[opciones]]
:::

### The upper tail: p > 0.99 {#seguros}

[[seguros_tramos]]

Expected failures under the model: 0.18. Observed: 2.

<ul class="bal-lista">
<li><b>Melilla:</b> p = 0.996. One model of thirteen (R0) gave it 0.98. With a higher threshold it leaves the class.</li>
<li><b>Las Palmas:</b> p > 0.999 in all thirteen. No threshold excludes it.</li>
<li><b>In votes, both are large errors:</b> 26 pp and 8 pp, far from the interval. They are not seats lost by a narrow margin.</li>
</ul>

In the other 204 options the class behaves as such: the vote of the list leaves the interval in 4 of {seguros}. Coverage of the provincial vote interval for the four national lists: {cubiertas} of {horquillas}, below the nominal 90 %.

::: plegable "The options with p > 0.99, one by one"
[[seguros_lista]]
:::

### Options with p ≥ 0.75 that did not happen {#sorpresas}

[[seguros]]

### Province by province {#provincias}

[sub] Forecast vote against real vote in each province, by list. The horizontal bar is the 90 % interval; a hollow dot is outside the interval.

[[g_voto]]

The lack of joint coverage ({cubiertas} of {horquillas}) is nearly all FA's: its intervals contain the result in fewer than half of the provinces, while those of PP, PSOE and Vox contain it about 95 % of the time, above the nominal 90 %. It is FA's map, not a provincial variance that is short in general. Nor are the errors independent noise: Vox is almost always below the diagonal (overestimated) and PP above it.

[[provincias]]

[[priv_provincias]]

[nota] "LH with AA*" is counterfactual B.

### By region {#comunidades}

[sub] Seat LH and vote error of the four national lists, weighted by valid vote.

[[comunidades]]

Catalonia, Andalusia and Madrid add up to half of the LH. The net LH compares the totals of the region and lets errors cancel between provinces.

## Why {#porque | Why}

The thirteen models share the step from national vote to provinces and miss the same seats. The error is in that step, not in the reading of the polls: the starting map, a missing list, the coalition sums and the absence of differential turnout. The cases, one by one:

### Andalusia: a list outside the support {#andalucia}

Adelante Andalucía (AA) won 4 seats. The model had no such category: all the space to the left of PSOE went to FA.

[[andalucia]]

The information was available: provincial polls gave it a seat, and a review of 9 November left it as an open high-priority item.

### Counterfactual with Adelante Andalucía {#contrafactual}

[sub] Two after-the-fact exercises on the published simulations, using only data from before 23 November. They are not forecasts.

In the regional election of May 2026: AA, {aa_mayo} thousand votes; Por Andalucía, {pora_mayo} thousand.

<ul class="bal-lista">
<li><b>A, same mass.</b> The simulated vote of the space is split between AA and FA in the May proportion of each province.</li>
<li><b>B, May level.</b> Each list starts from its May share, with the relative deviation of each simulation; the rest is rescaled.</li>
</ul>

[[contrafactual]]

[[contrafactual_total]]

A changes nothing: AA stays at 4 to 6 % and without a seat, because the mass of the space was half the real one. The support error was hiding a level error. B recovers {cf_aa} of 4 seats and takes the twelve-list LH from {cf_mal_pub} to {cf_mal} (El País, {cf_mal_ep}). B is chosen knowing the result: it bounds what was attainable and does not estimate what we would have published.

### Barcelona: same numerator, another denominator {#barcelona}

[[barcelona]]

e(PSOE) = +6.4 pp; provincial LH = 4, the largest.

[[barcelona_votos]]

The PSC repeats its votes. Turnout goes from {part_bcn_23} % to {part_bcn} % and the new vote goes to the others. The model carries shares over the 2023 electorate; it has no differential turnout term.

[[barcelona_modelos]]

No model captures it: they share the starting map. Two available signals pointed that way: the PSC won {psc_2024} % in Barcelona in the 2024 regional election, and the provincial breakdowns of GAD3, Sigma Dos and CIS gave it 11 to 13 seats.

[nota] That the new vote is pro-independence abstention from 2023 is an interpretation; the vote data do not prove it.

### Madrid {#madrid}

[[madrid]]

e(Vox) = +3.6 pp and e(FA) = −3.9 pp; a difference of two seats in each list. The first is the common error amplified; the second, FA's map.

### The Frente Amplio's map {#mapafa}

[sub] National marginal correct (6.5 % forecast, 6.7 % real); territorial distribution, not.

[[mapa_fa]]

FA's provincial distribution came from the 2024 European election. The errors have opposite signs by territory and cancel in the aggregate: negative where it ran with a strong territorial partner, positive where it faced a rival list (Andalusia) or the vote of a new partner was added (Las Palmas). Attributing this to the alliances is an interpretation.

### Castilla y León: three correlated options {#cyl}

[[cyl]]

Vox: 5 seats in the central allocation, 2 real. Ávila, Burgos and León fail, with p = 0.573, 0.672 and 0.752 and vote errors of 1 to 2.5 pp. They are not independent: they share the national Vox error, and PP and PSOE end above the forecast in almost the whole region.

### Galicia: narrow intervals {#galicia}

[[galicia]]

The BNG had its own category. The real vote falls outside the interval in all four provinces; the width was little more than 1 pp on each side.

### Las Palmas: coalition sum {#laspalmas}

[[las_palmas]]

Joint list of Sumar, Nueva Canarias, Podemos and IU. The model added the partners' 2023 votes, with no uncertainty on the transfer. It won less than half.

### Melilla: turnout {#melilla}

[[melilla]]

Turnout from {part_melilla_23} % to {part_melilla} %. e(PSOE) = −26 pp. The same mechanism as in Barcelona, with a single seat.

## Against others {#otros | Against others}

### The polls {#encuestas}

[sub] Last poll of each pollster with fieldwork finished before 24 November, El País and our forecast.

[[encuestas]]

The best pollster is {mejor_casa} (LH = {mejor_casa_mal}). El País is at rank {puesto_ep} (LH = {mal_voto_ep}). The differences at the top of the table are tenths of a point: one election does not rank anybody. In seats, Vox won {vox_real}; e(Vox) = {vox_nos} in our forecast and {vox_ep} in that of El País.

[nota] The twelve-list column exists only for those who published all twelve.

### SW Demoscopia: a test with its microdata {#sw}

[sub] 3,800 telephone interviews from 23 to 28 November, released by the pollster on 1 December. It published PSOE ahead.

The pollster argues that the information was in the data and that the weighting failed. That can be checked. The composition by recalled 2023 vote confirms the bias of the sample:

[[sw_recuerdo]]

The test applies a single rule, written before computing and with no parameters: full post-stratification by 2023 recall, with each category (each party, blank, spoilt and abstention) taken to its real fraction of the electorate.

[[sw_test]]

<ul class="bal-lista">
<li>Uncorrected, PSOE > PP. With the full correction, PP > PSOE: the order was in the data.</li>
<li>The full correction overcorrects: e(PSOE) = −3.2 pp, about 3.5 bootstrap standard deviations. The result lies between steps B and C.</li>
<li>The stated probability of voting does not discriminate: stated turnout is 0.96 and real turnout 0.795.</li>
<li>The effective sample size falls from 3,800 to about 2,100; the stated margin of error (±1.6 pp) corresponds to the former.</li>
</ul>

::: plegable "The pollster's ladder: recall weight raised to an intensity a"
[sub] Reproduction of what the pollster published. It is not part of the test: a is chosen after knowing the result.

[[sw_escalera]]

With a between 0.5 and 0.6 the LH drops below 1.4, better than any pollster in the table. The pollster's figures are correct. But a is not identified before the election: recalled vote has measurement error too, and how much to correct depends on how much. What the data bounded a priori was the interval between a = 0 and a = 1, from PSOE +1 to PP +8; the result was PP +4.
:::

[nota] Sex and age are not weighted (this project has no targets for them). Among the 232 respondents who did not vote in 2023: PP 33 %, PSOE 21 %, Vox 18 % and SALF 8 %; consistent with Barcelona and Melilla.

### El País {#elpais}

The forecast by Kiko Llaneras and Borja Andrino is the most comparable work: poll aggregation, simulation and probabilities by province.

[[elpais_nacional]]

[[elpais_medidas]]

::: si privado
[[priv_elpais]]
::: si no
A tie in the national aggregate: the same seat LH, a nearly identical majority probability and the same sign of error for PP and Vox.
:::

### Pollster bias {#sesgos}

[sub] s = e(right) − e(left), with right = PP + Vox (+ Cs) and left = PSOE + the Sumar space + Podemos. s > 0: the poll overestimates the lead of the right.

[[sesgos_grupos]]

<ul class="bal-lista">
<li><b>Client effect:</b> it exists and is 1 to 2.5 pp between groups.</li>
<li><b>Common effect:</b> larger and of varying sign. In 2023, s between +3 and +6 in every group; in 2016, below −4 in all of them.</li>
<li><b>Consequence:</b> a pollster with a fixed s looks right when the common error has the opposite sign to its own. The pollster does not change; the common error does.</li>
<li><b>29N:</b> the common error was not between blocs (s ≈ 0 on average) but inside the right: Vox up, PP down.</li>
<li><b>CIS:</b> s = −15.7 now and −6.0 in 2023. The only large and persistent bias.</li>
</ul>

[[sesgos_casas]]

[nota] The classification of the media outlets is ours (`data/vocab/medios_orientacion.csv`). Earlier elections: mean of each pollster's polls in the last three weeks. Few cases per group.

## Which model did best {#modelos | Which model did best}

[sub] The {n_modelos} models computed daily, on the same data, frozen on 23 November.

[[modelos]]

Best in votes: "{mejor_modelo}", LH = {mejor_modelo_mal}. The published one: {mal_voto2}, rank {puesto_modelo}. Twelve of thirteen lie in [{rango_lo}, {rango_hi}]; the spread between models is smaller than the error common to all. The outlier is "{peor_modelo}" ({peor_modelo_mal}), which starts from the 2023 result with a low gain.

::: plegable "Variants last computed on 15 November"
{n_viejos} variants without the last week of polls. They are not comparable with the ones above; the difference measures mostly the value of that week.

[[modelos_viejos]]
:::

### The combination against its components {#metamodelo}

[sub] The published forecast mixes seven models, one per family, with equal weights, at the level of provincial vote.

[[metamodelo]]

LH of the mix: {meta_pub}. Mean of the components' LH: {meta_media}. The mix matches the best component without knowing it in advance. The alternative mixes differ by less than 0.15 pp: the weights matter little.

[nota] The alternatives average national medians; the published one mixes provincial simulations. They are an approximation.

## What we change {#lecciones | What we change}

<ul class="bal-lista">
<li><b>Support:</b> every list to which a provincial poll gives a seat enters the model, plus a residual category with positive mass in each province.</li>
<li><b>Procedure:</b> an open high-priority item blocks the freeze.</li>
<li><b>Map:</b> when a political space is reorganised, its territorial distribution is rebuilt from the most recent election in each territory.</li>
<li><b>Turnout:</b> a differential turnout term by province; today there is none.</li>
<li><b>Tails:</b> the provincial variance of the three large lists was sufficient; it is short where the offer of lists changes. More variance there, coalition transfers with uncertainty and p clipped to [0.01, 0.99] in provinces.</li>
<li><b>Common error:</b> it is already in the national uncertainty; its correlation across provinces is missing from the reading of the "likely" seats.</li>
</ul>
