import { client, model } from '../config'

const message = await client.messages.create({
    model: model,
    max_tokens:1000,
    messages: [{
        role: 'user',
        content: 'Hello, cloude.'
    }]
})
console.log(JSON.stringify(message));

// for(const block of message.content) {
//     console.log(JSON.stringify(block))
//     if(block.type === 'text') {
//         console.log(block.text)
//     }
// }