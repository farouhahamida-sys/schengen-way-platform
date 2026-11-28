import { Link } from 'react-router-dom';
import {
  Bell, ArrowRight, UserPlus, Monitor, ShieldCheck, Send, Plane,
  Phone, MessageCircle, Mail, CheckCircle2, Clock, Cpu, ChevronRight,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { categoryLabel, parentCategories, childCategories } from '@/lib/category-utils';
import type { VisaCategory, Country } from '@/lib/types';
import { useVisaData } from '@/lib/data-hooks';

export default function LandingPage() {
  const { t, lang } = useI18n();
  const { categories, countries } = useVisaData();

  return (
    <div className="animate-fade-in">
      {/* Hero */}
      <section className="relative overflow-hidden bg-navy-950">
        <div className="absolute inset-0 bg-gradient-to-br from-navy-900 via-navy-950 to-navy-900" />
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: 'radial-gradient(circle at 25% 30%, #c8a45c 0%, transparent 40%), radial-gradient(circle at 75% 70%, #3a6299 0%, transparent 40%)',
        }} />

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/10 px-4 py-1.5 text-sm font-medium text-gold-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-gold-400" />
              </span>
              {t('tagline')}
            </div>

            <h1 className="text-balance text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              {t('hero.title')}
            </h1>

            <p className="mt-6 text-balance text-lg text-navy-200 sm:text-xl">
              {t('hero.subtitle')}
            </p>

            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                to="/dashboard"
                className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-400 to-gold-600 px-6 py-3.5 text-base font-semibold text-navy-900 shadow-xl transition-all hover:shadow-gold-500/30 hover:from-gold-300 hover:to-gold-500"
              >
                <Monitor className="h-5 w-5" />
                {t('hero.cta')}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-navy-600 bg-navy-800/50 px-6 py-3.5 text-base font-semibold text-white backdrop-blur-sm transition-all hover:border-gold-500/50 hover:bg-navy-700/50"
              >
                <UserPlus className="h-5 w-5 text-gold-400" />
                {t('hero.secondaryCta')}
              </Link>
            </div>

            {/* Stats */}
            <div className="mt-16 grid grid-cols-3 gap-4 sm:gap-8">
              <StatCard value={countries.length} label={t('hero.stat1')} />
              <StatCard value={categories.length} label={t('hero.stat2')} />
              <StatCard value={4} label={t('hero.stat3')} />
            </div>
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="bg-navy-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
              {t('process.title')}
            </h2>
            <p className="mt-4 text-lg text-navy-600">{t('process.subtitle')}</p>
          </div>

          <div className="mt-16 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <ProcessStep
              num="1"
              icon={UserPlus}
              title={t('process.step1')}
              desc={t('process.step1Desc')}
            />
            <ProcessStep
              num="2"
              icon={Bell}
              title={t('process.step2')}
              desc={t('process.step2Desc')}
            />
            <ProcessStep
              num="3"
              icon={Cpu}
              title={t('process.step3')}
              desc={t('process.step3Desc')}
            />
            <ProcessStep
              num="4"
              icon={Send}
              title={t('process.step4')}
              desc={t('process.step4Desc')}
            />
          </div>
        </div>
      </section>

      {/* Visa Types */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
              {t('visaTypes.title')}
            </h2>
            <p className="mt-4 text-lg text-navy-600">{t('visaTypes.subtitle')}</p>
          </div>

          <div className="mt-12 space-y-10">
            {countries.map((country) => {
              const countryCats = categories.filter((c) => c.country_id === country.id);
              if (countryCats.length === 0) return null;
              return (
                <CountryVisaSection
                  key={country.id}
                  country={country}
                  categories={countryCats}
                  lang={lang}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* Features strip */}
      <section className="bg-navy-900 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            <FeatureCard
              icon={Clock}
              title={t('dashboard.lastChecked')}
              desc={t('process.step3Desc')}
            />
            <FeatureCard
              icon={ShieldCheck}
              title={t('footer.disclaimer')}
              desc=""
            />
            <FeatureCard
              icon={CheckCircle2}
              title={t('status.available')}
              desc={t('hero.subtitle')}
            />
          </div>
        </div>
      </section>

      {/* Contact */}
      <section className="bg-navy-50 py-20" id="contact">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
              {t('contact.title')}
            </h2>
            <p className="mt-4 text-lg text-navy-600">{t('contact.subtitle')}</p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-3">
            <ContactCard
              icon={Phone}
              label={t('contact.phone')}
              value="+216 71 000 000"
              href="tel:+21671000000"
            />
            <ContactCard
              icon={MessageCircle}
              label={t('contact.whatsapp')}
              value="+216 00 000 000"
              href="https://wa.me/21600000000"
            />
            <ContactCard
              icon={Mail}
              label={t('contact.email')}
              value="contact@tunisiavisaalert.com"
              href="mailto:contact@tunisiavisaalert.com"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function CountryVisaSection({
  country, categories, lang,
}: {
  country: Country;
  categories: VisaCategory[];
  lang: 'fr' | 'ar';
}) {
  const parents = parentCategories(categories);

  return (
    <div className="rounded-3xl border border-navy-100 bg-navy-50/40 p-6 sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="text-4xl">{country.flag_emoji}</span>
        <div>
          <h3 className="text-2xl font-bold text-navy-900">{country.name}</h3>
          <p className="text-sm text-navy-500">{categories.length} {lang === 'ar' ? 'فئة' : 'catégories'}</p>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {parents.map((parent) => {
          const children = childCategories(categories, parent.id);
          return (
            <div
              key={parent.id}
              className="group rounded-2xl border border-navy-100 bg-white p-5 transition-all hover:border-gold-300 hover:shadow-md"
            >
              <div className="mb-3 flex items-center gap-3">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-navy-700 to-navy-900 text-gold-400 transition-transform group-hover:scale-110">
                  <Plane className="h-5 w-5" />
                </div>
                <h4 className="font-semibold text-navy-900">{categoryLabel(parent, lang)}</h4>
              </div>
              {children.length > 0 ? (
                <ul className="space-y-2">
                  {children.map((child) => (
                    <li key={child.id} className="flex items-start gap-2 text-sm text-navy-600">
                      <ChevronRight className="mt-0.5 h-4 w-4 flex-shrink-0 text-gold-500 rtl:rotate-180" />
                      <span>{categoryLabel(child, lang)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-navy-500">{parent.description}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatCard({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-xl border border-navy-700/40 bg-navy-800/40 px-4 py-5 backdrop-blur-sm">
      <div className="text-3xl font-bold text-gold-400 sm:text-4xl">{value}</div>
      <div className="mt-1 text-xs text-navy-200 sm:text-sm">{label}</div>
    </div>
  );
}

function ProcessStep({ num, icon: Icon, title, desc }: { num: string; icon: typeof Bell; title: string; desc: string }) {
  return (
    <div className="relative rounded-2xl border border-navy-100 bg-white p-6 shadow-sm transition-all hover:shadow-md">
      <div className="absolute -top-3 ltr:right-5 rtl:left-5 flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-gold-400 to-gold-600 text-sm font-bold text-navy-900 shadow-md">
        {num}
      </div>
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-lg font-semibold text-navy-900">{title}</h3>
      <p className="mt-2 text-sm text-navy-500">{desc}</p>
    </div>
  );
}

function FeatureCard({ icon: Icon, title, desc }: { icon: typeof Bell; title: string; desc: string }) {
  return (
    <div className="rounded-2xl border border-navy-700/40 bg-navy-800/40 p-6">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-gold-500/15 text-gold-400">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-base font-semibold text-white">{title}</h3>
      {desc && <p className="mt-2 text-sm text-navy-200">{desc}</p>}
    </div>
  );
}

function ContactCard({ icon: Icon, label, value, href }: { icon: typeof Phone; label: string; value: string; href: string }) {
  return (
    <a
      href={href}
      target={href.startsWith('http') ? '_blank' : undefined}
      rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
      className="group flex flex-col items-center gap-3 rounded-2xl border border-navy-100 bg-white p-6 text-center shadow-sm transition-all hover:border-gold-400 hover:shadow-lg"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-navy-700 to-navy-900 text-gold-400 transition-transform group-hover:scale-110">
        <Icon className="h-7 w-7" />
      </div>
      <div>
        <p className="text-sm font-medium text-navy-500">{label}</p>
        <p className="mt-1 font-semibold text-navy-900" dir="ltr">{value}</p>
      </div>
    </a>
  );
}
