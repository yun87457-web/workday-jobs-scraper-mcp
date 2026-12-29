import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
	Icon,
} from 'n8n-workflow';

const RAPIDAPI_HOST = 'workday-jobs-scraper-global-careers-api.p.rapidapi.com';

export class WorkdayJobsApi implements ICredentialType {
	name = 'workdayJobsApi';

	displayName = 'Workday Enterprise Jobs (RoleSignal) API';

	icon: Icon = { light: 'file:workdayjobs.svg', dark: 'file:workdayjobs.dark.svg' };

	documentationUrl = 'https://rapidapi.com/HYunLe/api/workday-jobs-scraper-global-careers-api';

	properties: INodeProperties[] = [
		{
			displayName: 'RapidAPI Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'Your RapidAPI key subscribed to Workday Enterprise Jobs (RoleSignal). The free plan includes monthly trial calls.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				'x-rapidapi-key': '={{$credentials.apiKey}}',
				'x-rapidapi-host': RAPIDAPI_HOST,
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: `https://${RAPIDAPI_HOST}`,
			url: '/detect',
			method: 'GET',
			qs: {
				company: 'nvidia.com',
			},
		},
	};
}
