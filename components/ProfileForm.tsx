"use client";

import { Hand, Lightbulb, Repeat, type LucideIcon } from "lucide-react";

import { useActionState } from "react";
import { saveProfile, type FormState } from "@/lib/actions/profile";
import { INTEREST_OPTIONS, MALAYSIAN_STATES } from "@/lib/config";
import type { DictKey } from "@/lib/i18n/dictionaries";

// Stored values stay in English (data); labels follow the chosen language.
const INTEREST_LABEL: Record<(typeof INTEREST_OPTIONS)[number], DictKey> = {
  "Food & beverage": "interest.food",
  Fashion: "interest.fashion",
  Crafts: "interest.crafts",
  Tech: "interest.tech",
  Agriculture: "interest.agri",
  Energy: "interest.energy",
  Education: "interest.education",
  Beauty: "interest.beauty",
  "Home & living": "interest.home",
  Services: "interest.services",
};
import type { Profile, Role } from "@/lib/types";
import { useT } from "./LangProvider";

export function ProfileForm({ profile, from }: { profile: Profile; from: "onboarding" | "profile" }) {
  const { t } = useT();
  const [state, action, pending] = useActionState<FormState, FormData>(saveProfile, {});
  const roles: { value: Role; label: string; desc: string; Icon: LucideIcon }[] = [
    { value: "founder", label: t("onb.founder"), desc: t("onb.founderD"), Icon: Lightbulb },
    { value: "validator", label: t("onb.validator"), desc: t("onb.validatorD"), Icon: Hand },
    { value: "both", label: t("onb.both"), desc: t("onb.bothD"), Icon: Repeat },
  ];

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="from" value={from} />
      <div>
        <label htmlFor="name" className="label">{t("onb.name")}</label>
        <input id="name" name="name" required maxLength={80} defaultValue={profile.name ?? ""} className="input" />
      </div>

      <fieldset>
        <legend className="label">{t("onb.role")}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {roles.map((r) => (
            <label key={r.value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line-strong p-3 has-checked:border-brand has-checked:bg-brand-light">
              <input type="radio" name="role" value={r.value} required defaultChecked={(profile.role ?? "both") === r.value} className="mt-1 accent-brand" />
              <span>
                <span className="flex items-center gap-1.5 font-semibold"><r.Icon className="h-4 w-4 text-brand" aria-hidden="true" />{r.label}</span>
                <span className="block text-xs text-muted">{r.desc}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="state" className="label">{t("onb.state")}</label>
        <select id="state" name="state" required defaultValue={profile.state ?? ""} className="input">
          <option value="" disabled>—</option>
          {MALAYSIAN_STATES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="label">{t("onb.interests")}</legend>
        <div className="flex flex-wrap gap-2">
          {INTEREST_OPTIONS.map((i) => (
            <label key={i} className="cursor-pointer rounded-full border border-line-strong px-3 py-1 text-sm has-checked:border-brand has-checked:bg-brand has-checked:text-on-brand has-focus-visible:ring-2 has-focus-visible:ring-brand/40">
              <input type="checkbox" name="interests" value={i} defaultChecked={profile.interests?.includes(i)} className="sr-only" />
              {t(INTEREST_LABEL[i])}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="skills" className="label">{t("onb.skills")}</label>
        <input id="skills" name="skills" maxLength={300} defaultValue={profile.skills ?? ""} placeholder="e.g. sewing, social media, cooking" className="input" />
      </div>

      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-brand">{t("profile.saved")} ✓</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">
        {pending ? t("common.loading") : from === "onboarding" ? t("onb.save") : t("profile.save")}
      </button>
    </form>
  );
}
