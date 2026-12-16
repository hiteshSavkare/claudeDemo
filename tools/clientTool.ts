import Anthropic from '@anthropic-ai/sdk'
import {config, client} from '../config'

const clientTools: Anthropic.Tool[] = [{
    name: 'get_weather',
    description: 'get weather name of given city',
    input_schema: {
        type: 'object',
        properties: {
            location: {
                type: 'string', description: 'city name'
            },
        },
        required: ['location']
    }

}]
const tooleMessages: Anthropic.MessageParam[] = [{
    role: 'user', content: 'get weather of delhi'
}]

const response = await client.messages.create({
    ...config,
    tools: clientTools,
    tool_choice:{ type: 'auto', disable_parallel_tool_use: true},
    messages: tooleMessages
})
const toolInUse = response.content.find((data)=> data.type === 'tool_use');
console.log(`Claude called ${toolInUse.name} with ${JSON.stringify(toolInUse.input)}`);

const weather = "15 degrees Celsius, partly cloudy"; // your weather lookup goes here

tooleMessages.push(
    {role: 'assistant',content: response.content},
    {
        role: 'user',content:[{type: 'tool_result',tool_use_id: toolInUse.id, content: weather}]
    }
)
const toolResponse = await client.messages.create({
    ...config,
    messages: tooleMessages,
    tool_choice: {type: 'auto',disable_parallel_tool_use: true}
})

console.log(`Claude responded with ${JSON.stringify(toolResponse)}`)