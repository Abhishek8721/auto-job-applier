import express from 'express';
import { COMPLIANCE_POLICY, DEFAULT_FILTERS } from '../config/defaults.js';

const router = express.Router();

router.get('/', (_req, res) => {
  const azureEndpoint = (process.env.AZURE_OPENAI_ENDPOINT || '').trim();
  const azureKey = (process.env.AZURE_OPENAI_API_KEY || '').trim();
  const azureDeployment = (process.env.AZURE_OPENAI_DEPLOYMENT || '').trim();
  const openaiKey = (process.env.OPENAI_API_KEY || '').trim();

  const azureReady = Boolean(azureEndpoint && azureKey && azureDeployment);
  const openaiReady = Boolean(openaiKey);

  const aiProvider = azureReady
    ? 'azure-openai'
    : openaiReady
    ? 'openai'
    : 'deterministic-fallback';

  const aiModel = azureReady
    ? azureDeployment
    : openaiReady
    ? process.env.OPENAI_MODEL || 'gpt-4o-mini'
    : 'deterministic-fallback';

  res.json({
    ok: true,
    service: 'automated-remote-job-applier-api',
    stateless: true,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    aiConfigured: azureReady || openaiReady,
    aiProvider,
    aiModel,
    azureEndpointConfigured: Boolean(azureEndpoint),
    azureApiKeyMissing: Boolean(azureEndpoint && !azureKey),
    integrations: {
      allowedPlatforms: ['linkedin.com', 'naukri.com'],
      jsearchConfigured: Boolean((process.env.JSEARCH_RAPIDAPI_KEY || '').trim()),
      serpApiConfigured: Boolean((process.env.SERPAPI_API_KEY || '').trim()),
      linkedinPartnerConfigured: Boolean((process.env.LINKEDIN_PARTNER_TOKEN || '').trim()),
      naukriPartnerConfigured: Boolean((process.env.NAUKRI_PARTNER_TOKEN || '').trim()),
      authorizedAtsEndpointConfigured: Boolean(
        (process.env.AUTHORIZED_ATS_ENDPOINT || '').trim()
      ),
    },
    compliancePolicy: COMPLIANCE_POLICY,
    defaultFilters: DEFAULT_FILTERS,
  });
});

export default router;
