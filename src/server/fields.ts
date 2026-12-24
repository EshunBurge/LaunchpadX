import type { Viewer } from './session';
import type { Field } from '@/components/client';
import { CAREER_STAGES, GOALS, HELP_AREAS, INTERESTS, SKILLS } from '@/lib/constants';

export function profileFields(u: Viewer, skills: string[]) {
  const p = u.profile!;
  const t = (name: string, label: string, value: string, extra: Partial<Field> = {}): Field => ({ name, label, value, ...extra });
  const checks = (name: string, label: string, options: string[], value: string[]): Field => ({ name, label, type: 'checks', options, value });
  return {
    basic: [t('name', 'Full name', u.name, { required: true, max: 60 }), t('username', 'Username', u.username ?? '', { required: true, max: 24 }), t('location', 'City or region (optional)', p.location, { max: 60 })],
    work: [
      t('headline', 'Professional headline', p.headline, { max: 120 }), t('currentRole', 'Current role', p.currentRole, { max: 80 }), t('company', 'Company or school (optional)', p.company, { max: 80 }),
      t('industry', 'Industry (optional)', p.industry, { max: 60 }), t('careerStage', 'Career stage', p.careerStage, { type: 'select', options: [['', 'Choose one'], ...CAREER_STAGES.map(s => [s, s] as [string, string])] }),
    ],
    skills: [checks('skills', 'Skills', SKILLS, skills), checks('interests', 'Technology interests', INTERESTS, p.interests)],
    networking: [checks('goals', 'Professional goals', GOALS, p.goals), checks('canHelp', 'I can help others with', HELP_AREAS, p.canHelp), checks('wantsHelp', "I'd like mentorship in", HELP_AREAS, p.wantsHelp)],
    about: [t('about', 'About you', p.about, { type: 'textarea', max: 1500 }), t('achievements', 'Achievements', p.achievements, { type: 'textarea', max: 1000 }),
      t('githubUrl', 'GitHub link', p.githubUrl), t('linkedinUrl', 'LinkedIn link', p.linkedinUrl), t('websiteUrl', 'Personal website', p.websiteUrl), t('portfolioUrl', 'Portfolio link', p.portfolioUrl)],
    privacy: [
      t('visibility', 'Who can see your full profile and posts', p.visibility, { type: 'select', options: [['MEMBERS', 'All members'], ['CONNECTIONS', 'Only my connections'], ['PRIVATE', 'Only me']], hint: 'Your name and photo stay visible so people you talk to can recognise you.' }),
      t('connectionPolicy', 'Who can send you connection requests', p.connectionPolicy, { type: 'select', options: [['EVERYONE', 'Any member'], ['MUTUALS', 'People who share a connection with me'], ['NOBODY', 'Nobody']] }),
      t('messagePolicy', 'Who can message you', p.messagePolicy, { type: 'select', options: [['CONNECTIONS', 'My connections'], ['NOBODY', 'Nobody']] }),
      { name: 'searchable', label: 'Show me in Discover and suggestions', type: 'checkbox', value: p.searchable, hint: 'Turn off to be found only by people who have your profile link.' },
      { name: 'showLocation', label: 'Show my location', type: 'checkbox', value: p.showLocation, hint: 'When off, nobody else sees it and it is not searchable.' },
      { name: 'showCompany', label: 'Show my company or school', type: 'checkbox', value: p.showCompany, hint: 'When off, nobody else sees it.' },
      { name: 'featureOnLanding', label: 'Feature my name and headline on the public home page', type: 'checkbox', value: p.featureOnLanding, hint: 'This is visible to anyone on the internet. Requires visibility set to All members.' },
    ] as Field[],
  };
}
