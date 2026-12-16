import { config, client } from "../config";
import { prompt1,prompt2,prompt3, prompt4, prompt5 } from "./prompt";
import { schema } from "./schema";

const response = await client.messages.create({
  ...config,
  messages: [
    {
      role: "user",
      content: prompt1,
    },
  ],
  output_config: {
    format: {
      type: "json_schema",
      schema,
    },
  },
});
console.log(JSON.stringify(response));
for (const block of response.content) {
    if(block.type === 'text'){
        console.log(block.text)
    }
}
