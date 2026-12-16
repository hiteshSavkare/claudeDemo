import Anthropic from "@anthropic-ai/sdk";

export const client = new Anthropic(); 
export const model = "claude-haiku-5-5"

export const config = {
    model: model,
    max_tokens: 1000,
}

export const totalTokensUsed = (response: any): number => {
    return response.usage?.input_tokens + response.usage?.output_tokens || 0;
}