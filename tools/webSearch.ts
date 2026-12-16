import Anthropic from '@anthropic-ai/sdk';
import {config, client, totalTokensUsed} from '../config'
import {z} from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

const presidentSchema = z.object({
country: z.string(),
name: z.string(),
service_period: z.string(),
title: z.string(),
empDtartment: z.string().optional()
})

const response = await client.messages.parse({
    ...config,
    messages: [{
        role: 'user',
        content: "first president of india? and them extract the key informaton from answer"
    }],
    tools:[{
        type:"web_search_20260209",
        name:"web_search"
    }],
    output_config:{
        format: zodOutputFormat(presidentSchema)
    }
})
console.log(response.parsed_output)
console.log(JSON.stringify(response), totalTokensUsed(response))
//console.log(JSON.stringify(response), totalTokensUsed(response))