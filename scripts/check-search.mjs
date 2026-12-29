#!/usr/bin/env node
/** Smoke-check query rules used by the directory (keep in sync with src/lib/query.ts). */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const QUERY_EXPAND = {
  发布稿: ["introducing"],
  introducing: ["发布稿"],
  定价: ["plans", "用量", "计费", "ultra", "heavy"],
  技能: ["skill"],
  坑: ["踩坑", "安全边界", "风控"],
};

const DENY_BEFORE = /(?:而不是|不是把|伪装成|不要把|并非|并不是)\s*$/;
const LIST_SEP = /[,，、/|]/;
const LATIN_TOKEN = /^[a-z0-9][a-z0-9 .'+-]*$/i;

function isLatinTokenQuery(query) {
  return LATIN_TOKEN.test(query.trim());
}

function isListContext(field, term) {
  if (!term) return false;
  const hay = field.toLocaleLowerCase("zh-CN");
  const needle = term.toLocaleLowerCase("zh-CN");
  let from = 0;
  while (from < hay.length) {
    const index = hay.indexOf(needle, from);
    if (index < 0) return false;
    const before = hay.slice(Math.max(0, index - 24), index);
    const after = hay.slice(index + needle.length, index + needle.length + 24);
    if (LIST_SEP.test(before) || LIST_SEP.test(after)) return true;
    from = index + needle.length;
  }
  return false;
}
const DISPLAY = {
  "app-store-grok-bot": "苹果商店：Grok Bot 同伴应用",
  "forum-not-security-boundary": "必读坑：Bot 不是安全边界",
  "docs-skills-routines": "技能与例程",
  "dailydose-masterclass": "实操课：把流程录成技能",
};

function isLatinLetterQuery(query) {
  return [...query].length === 1 && /^[a-zA-Z]$/u.test(query);
}

function isActiveQuery(query) {
  if (!query) return false;
  if (isLatinLetterQuery(query)) return false;
  return true;
}

function fieldMatches(field, term) {
  if (!term) return true;
  const hay = field.toLocaleLowerCase("zh-CN");
  const needle = term.toLocaleLowerCase("zh-CN");
  let from = 0;
  while (from < hay.length) {
    const index = hay.indexOf(needle, from);
    if (index < 0) return false;
    const before = hay.slice(Math.max(0, index - 16), index);
    if (DENY_BEFORE.test(before)) {
      from = index + needle.length;
      continue;
    }
    return true;
  }
  return false;
}

function matchesQuery(primary, blurb, query, extras = {}) {
  if (!isActiveQuery(query)) return true;
  if (fieldMatches(primary, query)) return true;
  if (!isLatinTokenQuery(query) && fieldMatches(blurb, query) && !isListContext(blurb, query)) {
    return true;
  }
  if ([...query].length <= 1) return false;
  if (extras.url && fieldMatches(extras.url, query)) return true;
  const extra = QUERY_EXPAND[query] ?? QUERY_EXPAND[query.replace(/\s+/g, "")];
  if (!extra) return false;
  return extra.some((term) => fieldMatches(primary, term.toLocaleLowerCase("zh-CN")));
}

const catalog = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../data/catalog.json"), "utf8"));

function primary(entry) {
  return [DISPLAY[entry.id] ?? entry.title, entry.title, ...(entry.tags ?? []), ...(entry.aliases ?? [])].join(" ");
}

function hits(q) {
  if (!isActiveQuery(q)) return [];
  return catalog.entries
    .filter((entry) => matchesQuery(primary(entry), entry.blurb, q, { url: entry.url, section: entry.section }))
    .map((entry) => entry.id);
}

function assert(cond, message) {
  if (!cond) {
    console.error(`search: ${message}`);
    process.exitCode = 1;
  }
}

const install = hits("安装");
assert(install.includes("docs-get-started"), "安装 misses 安装与第一次交接");
assert(install.includes("mindstudio-setup"), "安装 misses 安装并建立第一批智能体");
assert(!install.includes("cursor-help-mobile"), "安装 hits 手机端帮助");
assert(!install.includes("debbie-get-started"), "安装 hits Debbie 上手文 via get-started");

const slack = hits("Slack");
assert(slack.includes("cursor-help-connect-plugins"), "Slack misses 连接插件");
assert(slack.includes("usecarly-slack"), "Slack misses Slack 工作区");
assert(slack.includes("forum-slack-private-invite"), "Slack misses 私密频道例程");
assert(slack.includes("note-yoooheeei-slack"), "Slack misses note Slack 授权教程");
assert(slack.includes("note-gentosya-slack"), "Slack misses note Slack 共用电脑教程");
assert(slack.includes("youtube-engineers-workshop"), "Slack misses 官方工程场 Slack 开工");
assert(slack.includes("x-vasco-backlinks"), "Slack misses Vasco 外链回报 Slack");
assert(slack.includes("forum-slack-unlink"), "Slack misses 解绑旧号 Slack");
assert(slack.includes("x-n2parko-team-bots"), "Slack misses Team Bots Slack 叫岗");
assert(slack.includes("hn-team-bots"), "Slack misses HN Team Bots Slack 叫岗");
assert(slack.includes("youtube-one-person-course"), "Slack misses 一人公司课 Slack 协作");
assert(slack.includes("x-taylor-x402-slack"), "Slack misses Taylor x402 Slack");
assert(slack.includes("x-vincent-proactive-week"), "Slack misses Vincent 主动周 Slack");
assert(slack.includes("note-shinkodaira-week"), "Slack misses 新小平一周 Slack");
assert(slack.includes("youtube-eric-dots-muse-biz"), "Slack misses Eric Dots/Muse Slack 交接");
assert(slack.includes("x-logan-driveway-voice"), "Slack misses Logan 车道语音 Slack");
assert(slack.includes("agents-slack-bridge"), "Slack misses Agents Slack Bridge");
assert(slack.includes("youtube-geboku-dots-freee"), "Slack misses geboku dots/freee Slack 互传");
assert(slack.includes("youtube-matt-oct7"), "Slack misses Matt 10-07 Slack 团队");
assert(slack.includes("x-lauren-one-bot"), "Slack misses Lauren 日历+Slack 主 Bot");
assert(slack.includes("youtube-whats-new-1"), "Slack misses 10-08 官方工作坊 Slack");
assert(slack.includes("hn-slack-same-name"), "Slack misses HN 同名频道");
assert(slack.includes("forum-slack-handoff-owner"), "Slack misses Slack 转派只能给自己的 Bot");
assert(!slack.includes("cigar-coupon-outreach"), "Slack hits cigar via blurb list");
assert(!slack.includes("grok-bot-discord"), "Slack hits Discord deny-phrase");
assert(slack.includes("substack-jamespember-slack"), "Slack misses James Pember Slack");
assert(slack.includes("substack-bank-slack-leak"), "Slack misses 只读银行发进公司 Slack");
assert(slack.includes("youtube-ship-code-scale"), "Slack misses 官方工坊 Slack 九十分钟修 bug");
assert(slack.includes("substack-sischool-exception"), "Slack misses Team Bot 经 Slack 把客户特例记成全队规矩");
assert(slack.includes("youtube-matt-team"), "Slack misses Matt Palmer 全队副本");
assert(slack.includes("slack-grok-bridge"), "Slack misses 云电脑睡着时的 Slack 中继");
assert(slack.includes("note-ren-slack-paths"), "Slack misses note 三条 Slack 入口");
assert(slack.includes("forum-slack-dm-fail"), "Slack misses Slack 私信在读到之前就失败");
assert(slack.includes("forum-slack-empty-vm"), "Slack misses Slack 会话落在空虚拟机");
assert(slack.includes("x-bot-1-0"), "Slack misses 1.0 可分享进 Slack");
assert(slack.includes("youtube-meet-team-bots"), "Slack misses 官方 Team Bot 工作坊 Mimi");
assert(slack.includes("forum-solo-team-share"), "Slack misses 一人团队邀不到 Slack");
assert(slack.includes("forum-slack-channel-skills"), "Slack misses 频道线程读不到私人技能");
assert(slack.includes("x-fabriqa-resume"), "Slack misses fabriqa 换模型续跑");
assert(slack.includes("github-slack-presence"), "Slack misses 白名单 Slack 身份");
assert(slack.includes("reddit-klex-selfhost"), "Slack misses Klex 自托管接 Slack");
assert(slack.includes("note-butarou-orca-slack"), "Slack misses 额度中继改到 Slack 上的 Orca");
assert(slack.includes("forum-slack-channel-memory"), "Slack misses Slack 频道记忆关掉");
assert(slack.includes("github-photometric-slack"), "Slack misses 令牌留在本机的 Slack 中继");
assert(slack.includes("x-mingsong-919241"), "Slack misses Ming Slack 事件例程");
assert(slack.includes("note-humble-quail7206-f8a19a"), "Slack misses 两只 Bot 共用电脑画面打不开但 Slack 汇报继续");
assert(slack.length === 65, `Slack should be plugin + tutorials + private-invite + notes + workshop + vasco + unlink + team-bots + hn-team-bots + course + taylor + vincent + shinkodaira + eric + logan + agents-bridge + geboku + matt-oct7 + lauren + whats-new-1 + hn-slack-same-name + forum-slack-handoff-owner + jamespember + bank-slack + ship-code-scale + team-exception + forum-slack-unbound + matt-team + slack-grok-bridge + note-ren-slack-paths + forum-slack-dm-fail + forum-slack-empty-vm + x-bot-1-0 + youtube-meet-team-bots + forum-solo-team-share + forum-slack-channel-skills + x-fabriqa-resume + github-slack-presence + reddit-klex-selfhost + note-butarou-orca-slack + forum-slack-channel-memory + github-photometric-slack + linkedin-kurt-glore-fleet + note-bot-computer-screen-stopped-night + x-rishi-slack-bot-separate-from-app-bot + x-mingsong-919241 + note-humble-quail7206-f8a19a + qiita-bunabuna + grokshelf-1-14-0 + yt-windmill-hr + botstack + bili-team + linkedin-slack + note-unikoukokun-slack + teslanorth-slack + substack-shaheermalik-shared-thread + yt-eayqgoslcpe + studygrokbot-2026-12-26 + yt-mazmt3w1fvi + yt-xfbira3ntqs + grokbotweekly-p-set-up-your-grokbot-for-2027, got ${slack.length}: ${slack.join(",")}`);

const skill = hits("技能");
assert(skill.includes("docs-skills-routines"), "技能 misses 技能与例程");
assert(skill.length > 0, "技能 returned nothing");

const letterS = hits("s");
assert(letterS.length === 0, `one-letter s still searches (${letterS.length})`);
assert(hits("S").length === 0, "one-letter S still searches");

if (process.exitCode) {
  console.error("search check failed");
  console.error("安装", install);
  console.error("Slack", slack);
  console.error("技能", skill);
  console.error("s", letterS.length, letterS.slice(0, 12));
  process.exit(process.exitCode);
}

console.log(
  `search OK：安装 ${install.length} · Slack ${slack.length} · 技能 ${skill.length} · s ${letterS.length}`,
);
