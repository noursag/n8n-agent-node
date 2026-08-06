import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from "n8n-workflow";

export class PresentationAgentApi implements ICredentialType {
  name = "presentationAgentApi";

  displayName = "Presentation Agent API";

  documentationUrl = "https://github.com/n8n-io/n8n-nodes-starter";

  properties: INodeProperties[] = [
    {
      displayName: "Base URL",
      name: "baseUrl",
      type: "string",
      default: "http://host.docker.internal:8500",
      description:
        "The address of the Presentation Agent API. Use host.docker.internal instead of localhost since n8n runs inside Docker and needs to reach a service on the host machine.",
    },
    {
      displayName: "API Key",
      name: "apiKey",
      type: "string",
      typeOptions: { password: true },
      default: "",
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: "generic",
    properties: {
      headers: {
        "X-API-Key": "={{$credentials.apiKey}}",
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: "={{$credentials.baseUrl}}",
      url: "/health",
      method: "GET",
    },
  };
}
