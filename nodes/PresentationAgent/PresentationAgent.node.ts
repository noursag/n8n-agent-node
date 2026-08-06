import type {
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
} from "n8n-workflow";
import { NodeConnectionTypes, NodeOperationError } from "n8n-workflow";

export class PresentationAgent implements INodeType {
  description: INodeTypeDescription = {
    displayName: "Presentation Agent",
    name: "presentationAgent",
    group: ["transform"],
    version: 1,
    subtitle: '={{$parameter["topic"]}}',
    description:
      "Generates a researched PowerPoint deck on a given topic using an AI agent",
    defaults: {
      name: "Presentation Agent",
    },
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    usableAsTool: true,
    credentials: [
      {
        name: "presentationAgentApi",
        required: true,
      },
    ],
    properties: [
      {
        displayName: "Topic",
        name: "topic",
        type: "string",
        default: "",
        required: true,
        description: "The subject the generated presentation should cover",
      },
      {
        displayName: "Number of Content Slides",
        name: "numSlides",
        type: "number",
        default: 6,
        typeOptions: {
          minValue: 1,
          maxValue: 15,
        },
        description:
          "How many content slides to generate, not counting the closing questions slide",
      },
      {
        displayName: "Binary Property",
        name: "binaryPropertyName",
        type: "string",
        default: "data",
        description:
          "Name of the output binary property the generated .pptx file will be attached under",
      },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const returnData: INodeExecutionData[] = [];

    const credentials = await this.getCredentials("presentationAgentApi");
    const baseUrl = (credentials.baseUrl as string).replace(/\/+$/, "");

    for (let i = 0; i < items.length; i++) {
      const topic = this.getNodeParameter("topic", i) as string;
      const numSlides = this.getNodeParameter("numSlides", i) as number;
      const binaryPropertyName = this.getNodeParameter(
        "binaryPropertyName",
        i,
      ) as string;

      const response = await this.helpers.httpRequestWithAuthentication.call(
        this,
        "presentationAgentApi",
        {
          method: "POST",
          url: `${baseUrl}/generate`,
          body: {
            topic,
            num_slides: numSlides,
          },
          json: true,
        },
      );

      if (!response.success) {
        throw new NodeOperationError(
          this.getNode(),
          `Presentation agent failed: ${response.error ?? "unknown error"}`,
          { itemIndex: i, description: response.log },
        );
      }

      const binaryData = await this.helpers.prepareBinaryData(
        Buffer.from(response.file_base64, "base64"),
        response.filename ?? "presentation.pptx",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      );

      returnData.push({
        json: {
          success: true,
          topic,
          numSlides,
          log: response.log,
        },
        binary: {
          [binaryPropertyName]: binaryData,
        },
        pairedItem: { item: i },
      });
    }

    return [returnData];
  }
}
