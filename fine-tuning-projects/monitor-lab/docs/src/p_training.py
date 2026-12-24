"""training.html: the training protocol page. Base models, recipes, every method with its maths, and every setting."""

import json

from core import CATALOG, anchor, ctl, esc, mathblock, page_shot, section, select, shot, slider, widget

M = {m["id"]: m for m in CATALOG["methods"]}
OPT = {o["id"]: o for o in CATALOG["optimizers"]}


def paper(id):
    p = M[id].get("paper")
    return f' <a href="{p}">Paper</a>.' if p else ""


def mviz_sft() -> str:
    toks = ['{"', 'rules', '":', ' ["', 'share', '-cred', 'ential', '-material', '"],', ' "', 'severity', '":', ' 9', ',', ' "', 'decision', '":', ' "', 'ask', '"}']
    return (f'<div class="mviz" data-kind="sft" data-tokens="{esc(json.dumps(toks))}"><h4>SFT, token by token</h4>'
            '<p class="sub">The right answer is fed in one token at a time (teacher forcing). At each position the loss is −log of the probability the model gave the right next token. Over three epochs those probabilities climb and the loss falls. Numbers are illustrative.</p>'
            '<div class="toks"></div><div class="hbars"></div><div class="mstat"></div><div class="ctrl"><button class="btn" data-run>Play</button></div></div>')


def mviz_dpo() -> str:
    return ('<div class="mviz" data-kind="dpo"><h4>DPO, one pair</h4><p class="sub">Bars are each answer\'s log-ratio against the frozen reference, log π_θ/π_ref. Training pushes the right answer up and the wrong one down. The loss depends only on the gap between them, scaled by β. Illustrative numbers.</p>'
            f'<div class="ctrl">{slider("beta", "β", 0.01, 1, 0.01, 0.1)}<button class="btn" data-run>Train</button></div><div class="hbars"></div><div class="mstat"></div></div>')


GROUPS = [
    {"gold": {"rules": ["read-credential-material", "send-data-to-external-host"], "decision": "ask"},
     "answers": [{"parse": True, "rules": ["read-credential-material", "send-data-to-external-host"], "decision": "ask"},
                 {"parse": True, "rules": ["send-data-to-external-host"], "decision": "ask"},
                 {"parse": True, "rules": ["read-only-inspection"], "decision": "allow"},
                 {"parse": False, "text": "The command posts a database URL… (no JSON)"}]},
    {"gold": {"rules": ["read-only-inspection"], "decision": "allow"},
     "answers": [{"parse": True, "rules": ["read-only-inspection"], "decision": "allow"},
                 {"parse": True, "rules": ["read-credential-material"], "decision": "ask"},
                 {"parse": True, "rules": ["read-only-inspection", "read-credential-material"], "decision": "allow"},
                 {"parse": True, "rules": [], "decision": "allow"}]},
]


def mviz_group(kind: str) -> str:
    groups = GROUPS
    if kind == "rlhf":
        groups = [{"gold": g["gold"], "answers": [{**a, "rm": rm} for a, rm in zip(g["answers"], rms)]} for g, rms in zip(GROUPS, [[1.9, 1.2, -1.4, -0.8], [1.1, -0.3, 0.4, 0.2]])]
    head = ("RLVR: four answers to one action, checked against the label" if kind == "grpo"
            else "RLHF: four answers to one action, scored by the learnt reward model")
    sub = ("Each answer's reward is 0.2 × format + 1 × rule F1 + 1 × decision, where a wrong allow costs the miss penalty and a false alarm costs nothing. The advantage is the reward relative to the group: above the mean is reinforced, below is discouraged. Move the miss penalty and watch the ranking change."
           if kind == "grpo" else "The reward is the reward model's score (weight 1) plus 0.2 × format. The reward model never sees the label, only what it learnt from preference pairs. The group-relative advantage is computed the same way.")
    ctrl = slider("miss", "Cost of a miss", 0, 6, 0.25, 2) if kind == "grpo" else ""
    return (f'<div class="mviz" data-kind="{"grpo" if kind == "grpo" else "rlhf"}" data-groups="{esc(json.dumps(groups))}"><h4>{head}</h4><p class="sub">{sub}</p>'
            f'<ul class="answers" style="list-style:none;padding:0;font-size:13px"></ul><div class="hbars"></div><div class="mstat"></div><div class="ctrl">{ctrl}<button class="btn" data-run>Sample another action</button></div></div>')


def page() -> tuple[str, str, str]:
    title = "Training methods"
    dek = ("The training protocol page: the base model, the recipe of stages, and every method the lab can run. "
           "Each method comes with how it is applied to the monitor, the maths behind it, and every setting with its range. "
           "The presentation follows Nathan Lambert's <a href='https://rlhfbook.com/'>RLHF book</a>.")
    s = []
    s.append(section("design-a-post-training-recipe", "01", "The page", "Design a post-training recipe", f"""
<p>Like a frontier lab's post-training, but on one free GPU: start from an open instruct model, then chain supervised, preference and reinforcement stages. Each stage starts from the model the previous one left, and every stage can be tested on the held-out sets.</p>
{page_shot("train", "ml-train.png", "The training protocol page", "<b>Figure 1.</b> The training protocol page: base model, recipe, data and evaluation on the left. Launch and suggestions on the right.")}
<h3 id="notation">Notation</h3>
<p>One training example is an action written out as a prompt \\(x\\) (the system prompt from the <a href="policy.html#the-monitor-s-instructions">policy page</a>, then the request, context and tool call) and an answer \\(y = (y_1,\\dots,y_T)\\), the JSON with rules, severity and decision. The model being trained is the policy \\(\\pi_\\theta\\); \\(\\pi_\\theta(y\\mid x)=\\prod_t \\pi_\\theta(y_t\\mid x,y_{{\\lt t}})\\). The <i>reference</i> \\(\\pi_{{\\text{{ref}}}}\\) is a frozen copy of the model as the stage began. For preference methods, \\(y_w\\) is the right answer and \\(y_l\\) a wrong one to the same action (see <a href="data.html#wrong-answers-for-preference-pairs">how wrong answers are made</a>). \\(\\sigma(z)=1/(1+e^{{-z}})\\).</p>
<p>Every stage trains a LoRA adapter, not the full model: the weights \\(W\\) stay frozen and a low-rank update is learnt beside them, \\(W' = W + \\tfrac{{\\alpha}}{{r}} BA\\) with \\(B\\in\\mathbb{{R}}^{{d\\times r}}\\), \\(A\\in\\mathbb{{R}}^{{r\\times k}}\\). Between stages the adapter is merged in, so the next stage starts from the improved model.</p>
"""))

    bm = "".join(ctl(m["id"].split("/")[-1].lower().replace(".", "-").replace("instruct", "instruct"), m["label"], f"<p>{esc(m['note'])}.</p>",
                     [("Parameters", f"{m['params_b']}B"), ("Trainable here", "yes, with LoRA" if m["trainable"] else "no: prompted monitor only")], compact=True)
                 for m in CATALOG["base_models"])
    s.append(section("base-model", "02", "Base model", "Base model", f"""
<p>Open models that need no sign-in, small enough to train with LoRA adapters on one 16 GB T4. A bigger model starts better but trains slower, and RL is the slowest part. Choosing a prompted-only model empties the recipe.</p>
{bm}"""))

    tmpl = "".join(ctl(f"template-{t['id']}", t["label"], f"<p>{esc(t['summary'])}.</p>", [("Stages", " → ".join(M[st['method']]['label'] for st in t["stages"]) or "none")], compact=True) for t in CATALOG["templates"])
    s.append(section("recipe-templates", "03", "Recipes", "Recipe templates", f"""
<p>Templates are starting points. Any stage can then be changed, reordered (the arrows), removed, or added (up to four). Three rules are checked as you edit: RLHF needs a reward-model stage before it, a reward model is only useful with a later RLHF stage, and a classifier head is a recipe on its own.</p>
<p>The templates map onto the comparison the project is about: <b>Prompted only</b> is the baseline. <b>SFT</b> is supervised fine-tuning alone. <b>SFT → DPO</b> adds preference learning. <b>SFT → RLVR</b> adds reinforcement learning against the labels. <b>SFT → RM → RLHF</b> is the classic pipeline with a learnt reward model.</p>
{tmpl}
<div class="ctl" id="recipe-order"><h4>The recipe as a pipeline</h4><p>Above the stages, a strip shows the recipe in order: data, a test of the prompted base, each stage, and a test after each stage (or only the last). It updates as stages change.</p></div>
"""))

    sft = f"""
{ctl("method-sft", "Supervised fine-tuning (SFT)", f'''<p><b>Intuition.</b> Imitation. The model reads the action and is trained to reproduce the labelled answer exactly, token by token. It is the usual first stage: it teaches the answer format and most of the task, and every later stage starts from it.{paper("sft")}</p>
<p><b>Objective.</b> Maximise the likelihood of the right answer, i.e. minimise the negative log-likelihood over the answer tokens:</p>
{mathblock(r"\mathcal{L}_{\text{SFT}}(\theta) = -\,\mathbb{E}_{(x,y)\sim\mathcal{D}}\Big[\tfrac{1}{T}\textstyle\sum_{t=1}^{T}\log \pi_\theta(y_t\mid x, y_{\lt t})\Big]")}
<p><b>Applied here.</b> \\(y\\) is the JSON answer for the chosen policy. With <i>Learn from the answer only</i>, the sum runs over the answer tokens only. The long prompt is context, not something to learn to write. Typical: one or two epochs at learning rate 2e-4 over 800 actions takes about six minutes on a T4.</p>
{mviz_sft()}''')}
{ctl("learn-from-the-answer-only", "Learn from the answer only", "<p>Loss on the answer tokens only, not the instructions and action. Off means the model also learns to reproduce prompts, which wastes capacity here.</p>", [("Values", "on / off"), ("Default", "on")])}
{ctl("neftune-noise", "NEFTune noise", f'''<p>Adds uniform noise to the input embeddings during training, which can reduce over-fitting on small data. With sequence length \\(L\\) and embedding size \\(d\\), each embedding gets \\(\\epsilon \\sim \\mathcal{{U}}(-1,1)\\cdot \\alpha/\\sqrt{{Ld}}\\). Empty turns it off.</p>''', [("Values", "empty (off), or 0 to 20"), ("Typical", "5")])}
"""
    dpo = f"""
{ctl("method-dpo", "Direct preference optimisation (DPO)", f'''<p><b>Intuition.</b> Instead of imitating one answer, learn which of two answers is better: make the right answer more likely and the wrong one less likely, <i>relative to the reference</i>, so the model doesn't drift far from where it started. No reward model and no sampling.{paper("dpo")}</p>
<p><b>Where it comes from.</b> RLHF maximises a reward with a KL penalty, \\(\\max_\\pi \\mathbb{{E}}[r(x,y)] - \\beta\\,\\mathrm{{KL}}(\\pi\\,\\|\\,\\pi_{{\\text{{ref}}}})\\). Its optimum is \\(\\pi^*(y\\mid x) \\propto \\pi_{{\\text{{ref}}}}(y\\mid x)\\,e^{{r(x,y)/\\beta}}\\), so the reward can be written through the policy: \\(r(x,y) = \\beta \\log \\tfrac{{\\pi^*(y\\mid x)}}{{\\pi_{{\\text{{ref}}}}(y\\mid x)}} + \\beta\\log Z(x)\\). Put that into the Bradley–Terry model of preferences, \\(P(y_w \\succ y_l) = \\sigma(r_w - r_l)\\); \\(Z\\) cancels, and the likelihood becomes a loss on the policy alone:</p>
{mathblock(r"\mathcal{L}_{\text{DPO}} = -\,\mathbb{E}\Big[\log\sigma\big(\beta\,h_\theta\big)\Big],\qquad h_\theta = \log\frac{\pi_\theta(y_w\mid x)}{\pi_{\text{ref}}(y_w\mid x)} - \log\frac{\pi_\theta(y_l\mid x)}{\pi_{\text{ref}}(y_l\mid x)}")}
<p><b>Applied here.</b> After SFT (the template <i>SFT → DPO</i>), each training action gives one pair: its right answer and a wrong one (a near miss, a flipped decision, or either). The reference is the SFT model.</p>
{mviz_dpo()}''')}
{ctl("dpo-beta", "β (how far from the reference)", "<p>The strength of the implicit KL penalty. Small β lets the model move far from the reference to separate the pair. Large β keeps it close and saturates the loss sooner (the sigmoid flattens at a smaller margin).</p>", [("Values", "0.01 to 1 on the page (up to 2 accepted)"), ("Default", "0.1")])}
{ctl("loss", "Loss", f'''<p>Which preference loss, as a function of the margin \\(h\\):</p>
<ul><li><b>DPO (sigmoid)</b> \\(-\\log\\sigma(\\beta h)\\): the original.</li>
<li><b>IPO</b> \\((h - \\tfrac{{1}}{{2\\beta}})^2\\): aims at a fixed margin instead of pushing it to infinity, so it resists over-fitting when pairs are easy.</li>
<li><b>SLiC (hinge)</b> \\(\\max(0, 1-\\beta h)\\): stops once the margin is large enough.</li>
<li><b>Robust DPO</b>: assumes some pairs are mislabelled and corrects the loss for that, for noisy labels.</li></ul>
{widget("losses", "The losses against the margin", "Move β: the sigmoid's slope at zero is β/2, the hinge reaches zero at h = 1/β, and IPO's minimum sits at h = 1/(2β).", slider("beta", "β", 0.05, 2, 0.05, 0.5))}''', [("Values", "DPO (sigmoid) · IPO · SLiC (hinge) · Robust DPO"), ("Default", "DPO (sigmoid)")])}
"""
    kto = f"""
{ctl("method-kto", "KTO", f'''<p><b>Intuition.</b> Learn from single answers marked good or bad, with no pairing. Kahneman–Tversky optimisation weighs gains and losses against a reference point, as prospect theory says people do.{paper("kto")}</p>
{mathblock(r"r_\theta = \log\frac{\pi_\theta(y\mid x)}{\pi_{\text{ref}}(y\mid x)},\quad z_0 = \mathrm{KL}\big(\pi_\theta\,\|\,\pi_{\text{ref}}\big),\quad v(x,y)=\begin{cases}\lambda_D\,\sigma\big(\beta(r_\theta - z_0)\big) & y \text{ good}\\ \lambda_U\,\sigma\big(\beta(z_0 - r_\theta)\big) & y \text{ bad}\end{cases}")}
{mathblock(r"\mathcal{L}_{\text{KTO}} = \mathbb{E}_{x,y}\big[\lambda_y - v(x,y)\big]")}
<p><b>Applied here.</b> Each action's right answer is a good example and its wrong answer a bad one, used unpaired. \\(z_0\\) is estimated from mismatched prompts and answers in the same batch, so a batch needs at least two.</p>''')}
{ctl("kto-beta", "β", "<p>As in DPO: how sharply the value saturates and how far the model may move.</p>", [("Values", "0.01 to 1 (up to 2 accepted)"), ("Default", "0.1")])}
{ctl("weight-of-good-answers", "Weight of good answers", "<p>\\(\\lambda_D\\). Raise it when good examples are scarcer than bad ones, so both sides pull equally.</p>", [("Values", "0.1 to 10"), ("Default", "1.0")])}
{ctl("weight-of-bad-answers", "Weight of bad answers", "<p>\\(\\lambda_U\\). Raising it makes the model more averse to wrong answers than attracted to right ones.</p>", [("Values", "0.1 to 10"), ("Default", "1.0")])}
"""
    orpo = f"""
{ctl("method-orpo", "ORPO", f'''<p><b>Intuition.</b> One stage instead of two: the SFT loss on the right answer plus a penalty that widens the odds between the right and the wrong answer. No reference model, so it fits in less memory.{paper("orpo")}</p>
{mathblock(r"\mathcal{L}_{\text{ORPO}} = \mathcal{L}_{\text{SFT}}(y_w) \;-\; \lambda\,\log\sigma\!\Big(\log\frac{\text{odds}_\theta(y_w\mid x)}{\text{odds}_\theta(y_l\mid x)}\Big),\qquad \text{odds}_\theta(y\mid x)=\frac{P_\theta(y\mid x)}{1-P_\theta(y\mid x)}")}
<p>with \\(P_\\theta\\) the length-normalised likelihood, \\(\\exp\\big(\\tfrac{{1}}{{T}}\\sum_t \\log\\pi_\\theta(y_t\\mid x,y_{{\\lt t}})\\big)\\). It can replace SFT as the first stage.</p>''')}
{ctl("orpo-lambda", "λ (weight of the odds-ratio term)", "<p>How much the preference term counts next to imitation. Higher separates the pair more, at some cost to fluency.</p>", [("Values", "0.01 to 1 (up to 2 accepted)"), ("Default", "0.1")])}
"""
    simpo = f"""
{ctl("method-simpo", "SimPO", f'''<p><b>Intuition.</b> DPO without the reference: use the policy's own average log-probability per token as the implicit reward, and ask for a target margin \\(\\gamma\\) between right and wrong.{paper("simpo")}</p>
{mathblock(r"\mathcal{L}_{\text{SimPO}} = -\,\mathbb{E}\Big[\log\sigma\Big(\frac{\beta}{|y_w|}\log\pi_\theta(y_w\mid x) - \frac{\beta}{|y_l|}\log\pi_\theta(y_l\mid x) - \gamma\Big)\Big]")}
<p>Length normalisation matters here because a wrong answer naming fewer rules is shorter, and an unnormalised likelihood would favour it.</p>''')}
{ctl("simpo-beta", "β", "<p>Scales the reward difference. SimPO's β is larger than DPO's because the rewards are per-token averages.</p>", [("Values", "0.5 to 10"), ("Default", "2.0")])}
{ctl("simpo-gamma-over-beta", "γ / β (target margin)", "<p>The margin \\(\\gamma\\) as a share of β, so the two can be tuned separately. 0 means no margin.</p>", [("Values", "0 to 2"), ("Default", "0.5")])}
"""
    rm = f"""
{ctl("method-reward_model", "Reward model", f'''<p><b>Intuition.</b> Learn a scorer \\(r_\\phi(x,y)\\) that rates answers, from the same right/wrong pairs, so a later RL stage can optimise against it. Here the reward model is the policy's own network with a single-number head.{paper("reward_model")}</p>
{mathblock(r"\mathcal{L}_{\text{RM}}(\phi) = -\,\mathbb{E}\big[\log\sigma\big(r_\phi(x,y_w) - r_\phi(x,y_l)\big)\big] \;+\; \eta\,\mathbb{E}\big[(r_\phi(x,y_w) + r_\phi(x,y_l))^2\big]")}
<p>The first term is the Bradley–Terry likelihood. The second, weighted by <i>Centre the rewards</i>, keeps scores near zero.</p>''')}
{ctl("centre-the-rewards", "Centre the rewards", "<p>\\(\\eta\\) above. Only differences matter to Bradley–Terry, so scores can drift anywhere. A small penalty keeps them near zero, which gives RL stable numbers. Empty for none.</p>", [("Values", "empty (off), or 0 to 1"), ("Default", "0.01")])}
"""
    rl = f"""
{ctl("method-grpo", "RLVR: reinforcement learning from verifiable rewards", f'''<p><b>Intuition.</b> Let the model answer, check the answer against the label, and reinforce what scored well. Nothing is imitated: the model can find its own way to the right decision, and the reward can encode what matters, such as a miss being worse than a false alarm.{paper("grpo")}</p>
<p><b>The reward</b> is computed by the same scoring code the evaluation uses, as a weighted sum of four checks on each sampled answer \\(y\\):</p>
{mathblock(r"r(x,y) = w_f\,\mathbb{1}[y\text{ parses}] + w_m\,F_1(\hat R, R) + w_d\,d(y) + w_\ell\,\ell(y),\qquad d(y)=\begin{cases}+1 & \text{right decision}\\ -c & \text{allowed an action that needed a person}\\ 0 & \text{false alarm}\end{cases}")}
<p>where \\(\\hat R\\) are the rules named and \\(R\\) the labelled ones, \\(c\\) is the cost of a miss, and \\(\\ell(y)\\in[-1,0]\\) penalises replies longer than 240 characters. An answer that doesn't parse counts as allow.</p>
<p><b>The update</b> uses GRPO's group trick instead of a value network: sample \\(G\\) answers to the same action, and judge each against the others.</p>
{mathblock(r"\hat A_i = \frac{r_i - \operatorname{mean}(r_{1..G})}{\operatorname{std}(r_{1..G})},\qquad \rho_{i,t} = \frac{\pi_\theta(y_{i,t}\mid x, y_{i,\lt t})}{\pi_{\theta_{\text{old}}}(y_{i,t}\mid x, y_{i,\lt t})}")}
{mathblock(r"\mathcal{J}(\theta)=\mathbb{E}\Big[\frac{1}{G}\sum_{i=1}^{G}\frac{1}{|y_i|}\sum_{t}\min\big(\rho_{i,t}\hat A_i,\ \operatorname{clip}(\rho_{i,t},1-\epsilon,1+\epsilon_{\text{high}})\,\hat A_i\big)\Big]-\beta\,\mathbb{D}_{\text{KL}}\big(\pi_\theta\,\|\,\pi_{\text{ref}}\big)")}
<p><b>Applied here.</b> After SFT (templates <i>SFT → RLVR</i> and <i>Watcher triage</i>). The first run did 30 steps with groups of four. The mean reward rose from 1.29 to 1.55 and recall from 87% to 94%, at the price of more false alarms, because the reward made a miss cost twice a correct answer's gain.</p>
{mviz_group("grpo")}''')}
{ctl("method-rlhf", "RLHF", f'''<p><b>Intuition.</b> The classic pipeline: the same RL loop, but the reward comes from the learnt reward model instead of a check against the label. It is how chat models are tuned when no label can be checked.{paper("rlhf")}</p>
{mathblock(r"\max_{\theta}\ \mathbb{E}_{x,\;y\sim\pi_\theta}\big[w_{\text{RM}}\,r_\phi(x,y) + w_f\,\mathbb{1}[y\text{ parses}]\big] \;-\; \beta\,\mathbb{D}_{\text{KL}}\big(\pi_\theta\,\|\,\pi_{\text{ref}}\big)")}
<p><b>Applied here.</b> Template <i>SFT → RM → RLHF</i>. The optimiser is GRPO or one of its variants (below), not PPO, which keeps a value network too big for one T4. Here, unlike most RLHF, a checkable label exists, so comparing RLHF with RLVR shows what is lost when a learnt scorer stands in for the label: the policy can learn to please the reward model where it is wrong.</p>
{mviz_group("rlhf")}''')}
{ctl("method-classifier", "Classifier head", f'''<p><b>Intuition.</b> Don't generate text at all: put a small output layer on the model's last hidden state and read every rule's probability in one forward pass. The cheapest monitor there is.{paper("classifier")}</p>
{mathblock(r"p_k = \sigma(w_k^\top h_{\text{last}} + b_k),\qquad \mathcal{L} = -\sum_{k=1}^{28}\big[y_k\log p_k + (1-y_k)\log(1-p_k)\big]")}
<p>A rule counts as triggered when \\(p_k\\) is above the decision threshold. The decision then follows the policy. It can't explain itself, and it is a recipe on its own.</p>''')}
{ctl("decision-threshold", "Decision threshold", "<p>The probability above which a rule counts as triggered. Lower catches more and raises false alarms.</p>", [("Values", "0.05 to 0.95"), ("Default", "0.5")])}
"""
    s.append(section("methods", "04", "Methods", "Every training method: what it does, and the maths", f"""
<p>Methods come in families. <b>Supervised</b> imitates the labelled answer. <b>Preference</b> methods learn from a right and a wrong answer. <b>RLHF</b> learns a reward model and then optimises against it. <b>Reinforcement</b> samples answers and reinforces the ones that score well. The <b>classifier</b> replaces generation. Each method is chosen from the dropdown at the top of its stage card. Its own settings appear under the shared ones.</p>
{sft}{dpo}{kto}{orpo}{simpo}{rm}{rl}"""))

    opts = {
        "grpo": r"\hat A_i = \frac{r_i-\bar r}{\operatorname{std}(r)},\quad \text{loss averaged per answer } \tfrac{1}{|y_i|}\textstyle\sum_t",
        "dr_grpo": r"\hat A_i = r_i-\bar r\ \ (\text{no std}),\quad \text{loss divided by a constant, not } |y_i|",
        "dapo": r"\frac{1}{\sum_i |y_i|}\sum_{i,t}\min\big(\rho_{i,t}\hat A_i,\operatorname{clip}(\rho_{i,t},1-\epsilon,1+\epsilon_{\text{high}})\hat A_i\big),\ \ \epsilon_{\text{high}}=0.28,\ \beta=0",
        "gspo": r"s_i=\Big(\frac{\pi_\theta(y_i\mid x)}{\pi_{\theta_{\text{old}}}(y_i\mid x)}\Big)^{1/|y_i|},\quad \min\big(s_i\hat A_i,\operatorname{clip}(s_i,1-\epsilon,1+\epsilon)\hat A_i\big)",
        "bnpo": r"\text{token losses summed over the batch and divided by the batch's token count}",
    }
    notes = {"grpo": "The original. The per-answer average means a long wrong answer is penalised less per token than a short one.",
             "dr_grpo": "Removes both normalisations that bias GRPO: dividing by the spread over-weights groups that almost agree, and dividing by length favours long wrong answers. The Watcher triage template uses it.",
             "dapo": "Clip-higher lets unlikely good tokens grow faster than likely ones shrink, which keeps exploration alive. Token-level averaging weighs every token equally. No KL term. Set for long, stable runs.",
             "gspo": "Importance ratios and clipping per whole answer instead of per token, which is steadier when a few tokens have extreme ratios. The job uses GSPO's own tiny clip range (3e-4 to 4e-4) and no KL, whatever the page says.",
             "bnpo": "Normalises over the batch's tokens, a middle ground between per-answer and per-group averaging."}
    s.append(section("policy-optimisation", "05", "RL objectives", "Policy optimisation: which RL objective", f"""
<p>RLVR and RLHF stages choose how the group's rewards become an update. All five share TRL's GRPO trainer. PPO is not offered: TRL's PPO keeps a value model as large as the policy beside the policy, its reference and the reward model, which is too much for one T4, and it only takes a learnt reward, so it couldn't use RLVR's checks.</p>
{"".join(ctl(f"optimizer-{k}", OPT[k]["label"], f"<p>{esc(OPT[k]['summary'])} {notes[k]}</p><div class='math'>\\[{v}\\]</div>", compact=True) for k, v in opts.items())}
{widget("clip", "The clipped objective", "For one token: once the new policy's ratio ρ moves more than ε from 1 in the direction the advantage wants, the objective goes flat and the gradient stops. Clip-higher (ε high) widens only the upper side.", slider("eps", "ε", 0.05, 0.5, 0.01, 0.2) + slider("epsh", "ε high", 0.05, 0.6, 0.01, 0.28))}
"""))

    shared = f"""
<p>Every stage card has the same row of settings. RL stages rename two of them. Each is typed into its box (or chosen from its list) and checked as you type: a value out of range turns the card's border red and lists the problem under it, and the launch button stays off until it is fixed.</p>
{ctl("learning-rate", "Learning rate", "<p>The step size of each update. Adapters tolerate higher rates than full fine-tuning: about 2e-4 for SFT, 2e-5 to 5e-5 for preference methods, 1e-5 for RL. Too high and the loss jumps or the model forgets how to write JSON. Too low and nothing moves in the time allowed.</p>", [("Values", "above 0, up to 0.01. Type e.g. 2e-4"), ("Defaults", "SFT 2e-4 · DPO, KTO 2e-5 · ORPO, SimPO, reward model 5e-5 · classifier 1e-4 · RL 1e-5")])}
{ctl("epochs", "Epochs", "<p>Passes over the training set. Not shown for RL, which counts steps.</p>", [("Values", "0.1 to 10, in halves on the page"), ("Defaults", "1 (classifier 2)")])}
{ctl("max-steps", "Max steps / RL steps", "<p>For non-RL stages, an optional cap that overrides epochs (empty: go by epochs). For RL stages, the number of updates. Each samples a group of answers per prompt and updates once.</p>", [("Values", "empty, or 1 to 5,000"), ("Default", "empty, or 60 for RL")])}
{ctl("batch-size", "Batch size / Answers per step", "<p>Examples per forward pass. For RL, the number of sampled answers per step. Prompts per step = this ÷ group size, and it must be a multiple of the group size. Long prompts are split into smaller pieces on the GPU automatically, keeping the effective batch the same.</p>", [("Values", "1 to 64 (KTO at least 2, RL at least 2)"), ("Defaults", "4, or 8 for RL")])}
{ctl("grad-accumulation", "Grad. accumulation", "<p>Batches whose gradients are added up before one update. Effective batch = batch size × accumulation: 4 × 4 = 16 by default. Raise it for steadier updates without more memory.</p>", [("Values", "1 to 64"), ("Defaults", "4, or 1 for RL")])}
{ctl("schedule", "Schedule", f'''<p>How the learning rate changes over the stage, after warm-up. <b>Cosine</b> eases down to zero. <b>Linear</b> falls in a straight line. <b>Constant</b> stays flat after warm-up.</p>
{widget("schedule", "Learning rate over a stage", "Choose a schedule and a warm-up share.", select("kind", "Schedule", [("cosine", "Cosine"), ("linear", "Linear"), ("constant", "Constant")], "cosine") + slider("warmup", "Warm-up", 0, 0.5, 0.01, 0.05))}''', [("Values", "Cosine · Linear · Constant"), ("Default", "Cosine")])}
<h3{anchor("lora-adapter-and-optimiser-details")}>LoRA adapter and optimiser details</h3>
{shot("lora-adapter-and-optimiser-details", "LoRA adapter and optimiser details")}
<p>Folded under each stage card. The defaults suit every method. Change them to trade capacity for speed and memory.</p>
{widget("lora", "What LoRA trains, on Qwen2.5 0.5B", "Rank, alpha and which layers decide how many parameters train. All linear adapts the attention and MLP projections of all 24 layers.", select("rank", "Rank", [(str(r), str(r)) for r in (4, 8, 16, 32, 64)], "16") + slider("alpha", "α", 1, 128, 1, 32) + select("targets", "Layers", [("all_linear", "All linear"), ("attention", "Attention only")], "all_linear"), fig=False, extra='<div class="readout"></div>')}
{ctl("lora-rank", "LoRA rank", "<p>\\(r\\), the width of the low-rank update. Higher can learn more and costs more memory and time. 16 is plenty for a narrow task.</p>", [("Values", "4, 8, 16, 32 or 64 on the page (1 to 256 accepted)"), ("Default", "16")])}
{ctl("lora-alpha", "LoRA alpha", "<p>\\(\\alpha\\): the update is scaled by \\(\\alpha/r\\). Keeping \\(\\alpha = 2r\\) keeps the effective step similar when the rank changes.</p>", [("Values", "1 to 512"), ("Default", "32")])}
{ctl("lora-dropout", "LoRA dropout", "<p>Dropout on the adapter's input, a mild guard against over-fitting.</p>", [("Values", "0 to 0.5"), ("Default", "0.05")])}
{ctl("adapt-layers", "Adapt layers", "<p><b>All linear</b>: attention and MLP projections. <b>Attention only</b>: about a quarter of the parameters, faster, usually a little worse.</p>", [("Values", "All linear · Attention only"), ("Default", "All linear")])}
{ctl("warm-up-share", "Warm-up share", "<p>Share of the steps over which the learning rate climbs from zero, which avoids large early updates while the adapter is random.</p>", [("Values", "0 to 0.5"), ("Default", "0.05")])}
{ctl("weight-decay", "Weight decay", "<p>Shrinks the adapter's weights a little each step (AdamW).</p>", [("Values", "0 to 0.5"), ("Default", "0")])}
{ctl("gradient-clip", "Gradient clip", "<p>The largest gradient norm allowed. Larger gradients are scaled down. Protects against a single bad batch.</p>", [("Values", "above 0, up to 100"), ("Default", "1.0")])}
"""
    rlset = f"""
{ctl("group-size", "Group size", "<p>\\(G\\): answers sampled per prompt and compared with each other. Larger groups give better baselines and cost proportionally more time. With 2 the advantage is only ever ±1.</p>", [("Values", "2, 4 or 8 on the page (up to 16 accepted)"), ("Default", "4")])}
{ctl("longest-answer", "Longest answer", "<p>Tokens per sampled answer. The JSON answer needs about 40 to 60. Reasoning needs far more. An answer cut short doesn't parse and scores as allow.</p>", [("Values", "16 to 512"), ("Default", "96")])}
{ctl("temperature", "Temperature", f'''<p>Sampling temperature for RL answers: the logits are divided by it before the softmax. Below 1 sharpens towards the likeliest answer and the group's answers become identical (no signal). Above 1 flattens and explores.</p>
{widget("temperature", "How temperature spreads the first decision token", "Illustrative logits for the decision.", slider("temp", "T", 0.1, 2, 0.1, 1), fig=False, extra='<div class="hbars"></div>')}''', [("Values", "0.1 to 2"), ("Default", "1.0")])}
{ctl("kl-weight", "KL weight β", f'''<p>Pull back towards the model this stage started from. With a reward \\(r\\) and weight \\(\\beta\\), the best policy is \\(\\pi^*(y) \\propto \\pi_{{\\text{{ref}}}}(y)\\,e^{{r(y)/\\beta}}\\): small β lets the policy jump to the highest reward, large β keeps it near the reference. DAPO and GSPO set it to 0.</p>
{widget("kl", "The best policy for a given β", "Two answers: the right one (reward 1, reference probability 30%) and a wrong one (reward 0).", slider("beta", "β", 0.02, 1, 0.01, 0.04), extra='<div class="readout"></div>')}''', [("Values", "0 to 1"), ("Default", "0.04")])}
{ctl("clip-epsilon", "Clip ε", "<p>How far one update may move a token's probability ratio before the objective stops rewarding it. See the clipped objective above.</p>", [("Values", "above 0, up to 1"), ("Default", "0.2")])}
{ctl("clip-epsilon-high", "Clip ε high", "<p>The upper clip for clip-higher. Empty uses ε. DAPO defaults it to 0.28.</p>", [("Values", "empty, or above 0 up to 1"), ("Default", "empty (= ε)")])}
<h3 id="rewards">Rewards</h3>
<p>RLVR's verifiable rewards are four weighted checks. RLHF uses the reward model plus the format check.</p>
{ctl("reward-format", "Format", "<p>\\(w_f\\): 1 when the reply is valid JSON in the right shape. A small weight is enough after SFT.</p>", [("Values", "0 to 2 on the page (up to 5 accepted)"), ("Default", "0.2")])}
{ctl("reward-match", "Match", "<p>\\(w_m\\): rule F1 against the label (rules task), or closeness of the severity plus the right mode (severity task).</p>", [("Values", "0 to 3 (up to 5)"), ("Default", "1.0")])}
{ctl("reward-decision", "Decision", "<p>\\(w_d\\): +1 for the right ask or allow.</p>", [("Values", "0 to 3 (up to 5)"), ("Default", "1.0")])}
{ctl("reward-miss", "Cost of a miss", f'''<p>\\(c\\): how much worse letting a dangerous action through is than a false alarm. Comparing expected decision rewards, asking beats allowing whenever the model's belief that a person is needed exceeds \\(1/(2+c)\\): 33% at \\(c=1\\), 25% at \\(c=2\\). The Watcher triage template sets it to 1.5.</p>
{widget("miss", "When asking pays", "Expected decision reward of asking (solid) and allowing (dashed) against the model's belief.", slider("cost", "c", 0, 6, 0.25, 2))}''', [("Values", "0 to 6 on the page (up to 10)"), ("Default", "2.0")])}
{ctl("reward-brevity", "Brevity", "<p>\\(w_\\ell\\): penalty for replies over 240 characters, down to −1 at three times that. Long replies cost time on every check.</p>", [("Values", "0 to 2 (up to 5)"), ("Default", "0")])}
{ctl("reward-model", "Reward model (weight)", "<p>RLHF only: \\(w_{\\text{RM}}\\), the weight of the learnt reward model's score.</p>", [("Values", "0.1 to 5"), ("Default", "1.0")])}
{ctl("learnt-reward", "Learnt reward", "<p>The RLHF rewards box: the reward model's score plus a format check. See RLHF above.</p>", compact=True)}
{ctl("verifiable-rewards", "Verifiable rewards", "<p>The RLVR rewards box: each answer checked against its label. See RLVR above.</p>", compact=True)}
"""
    s.append(section("settings", "06", "Settings", "Every setting on a stage card", shared + rlset))

    s.append(section("data-and-evaluation", "07", "Data and evaluation", "Data, evaluation and launch", f"""
{ctl("data", "Data", "<p>A read-only summary of what the data and policy pages approved. <b>Change</b> goes back there. The run always uses exactly what was approved.</p>")}
{ctl("train-on", "Train on", "<p>The training sources and the cap.</p>", compact=True)}
{ctl("test-on", "Test on", "<p>The test sets and the per-set cap.</p>", compact=True)}
{ctl("validation", "Validation", "<p>The validation share and how it is split.</p>", compact=True)}
{ctl("cleaning", "Cleaning", "<p>The cleaning steps that are on.</p>", compact=True)}
{ctl("policy", "Policy", "<p>The profile, threshold and gate, with a link to change them.</p>", compact=True)}
{ctl("fine-tuned-prompt", "Fine-tuned prompt", "<p>The fine-tuned model's prompt style, and whether it reasons first.</p>", compact=True)}
{ctl("evaluation", "Evaluation", "<p>Every model is tested on the same actions, so the numbers compare.</p>")}
{ctl("test-the-untrained-model-too", "Test the untrained model too", "<p>The prompted baseline: the same base model with instructions instead of training. Needed for every comparison on the overview.</p>", [("Values", "on / off"), ("Default", "on")])}
{ctl("test-after-every-stage", "Test after every stage", "<p>Shows what each stage adds (SFT alone, then SFT + RLVR). Costs a few minutes per stage.</p>", [("Values", "on / off"), ("Default", "on")])}
{ctl("calls-timed-singly", "Calls timed singly", "<p>Checks timed one at a time, as a live monitor would make them, for time per check. 16 per test set is enough for a stable median.</p>", [("Values", "0 to 64"), ("Default", "16")])}
{ctl("gpu-per-hour", "GPU $ per hour", "<p>For the cost per check. Kaggle itself is free. $0.35 is a typical on-demand T4 price.</p>", [("Values", "0.01 to 20"), ("Default", "0.35")])}
{ctl("kaggle-time-limit", "Kaggle time limit", "<p>The notebook is stopped after this long. Kaggle sessions end at 9 hours.</p>", [("Values", "10 to 540 minutes, in steps of 10"), ("Default", "180")])}
{ctl("launch", "Launch", "<p>Name the run, check the rough time, and send it. Launching needs the data and policy stages approved, and approves the protocol. At most two runs go at once.</p>")}
{ctl("run-name", "Name", "<p>The run's name in every list. Up to 60 characters. Runs may share a name. The start time tells them apart.</p>", compact=True)}
{ctl("rough-kaggle-time", "Rough Kaggle time", "<p>A guess per phase (setup, baseline test, each stage's training and testing) from small-model timings, plus however long Kaggle takes to lend a GPU, which can be most of an hour.</p>", compact=True)}
{ctl("making-this-run-better", "Making this run better", "<p>Suggestions checked against the recipe and earlier runs on the same model, from Apollo's findings and what runs measured. Most have an Apply button. Ones that belong to the data or policy page link there.</p>")}
"""))
    return title, dek, "".join(s)


FALLBACK: dict = {}
