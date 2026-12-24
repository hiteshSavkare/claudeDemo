import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({
  name: "claudeLab",
  version: "1.0.0",
});

const orders: Record<
  string,
  { customer: string; total: number; status: string }
    > = {
    "ORD-1001": { customer: "Apex Retail", total: 47200, status: "shipped" },
    "ORD-1002": { customer: "Cafe Mocha", total: 300, status: "pending" },
    "ORD-1003": { customer: "Cafe Indian", total: 200, status: "pending" },
    "ORD-1004": { customer: "Restaurant", total: 3003, status: "Delivered" },
    "ORD-1005": { customer: "Cafe Indian", total: 4200, status: "shipped" },
    };

// Register the "get_order" tool with the MCP server
server.registerTool(
  "get_order",
  {
    description: "Get details of a specific order by its ID.",
    inputSchema: {
      order_id: z
        .string()
        .describe("The unique identifier of the order to retrieve. eg: ORD-0000"),
    },
  },
  async ({ order_id }) => {
    if (!orders[order_id]) {
      throw new Error(JSON.stringify({isError: true, error: `Order with ID ${order_id} not found.`}));
    }
    return {
      content: [{ type: "text", text: JSON.stringify(orders[order_id]) }],
    };
  },
);

// list_orders_by_customer : find out all order by name of customer

server.registerTool(
    "list_orders_by_customer",
    {
        description: "List oder details by name of customer",
        inputSchema: {
            customer_name: z.string().describe("input name of the customer")
        }
    },
    async ({customer_name}) => {
        const customerOrders = [];
        for(const id of Object.keys(orders)){
            if(customer_name === orders[id].customer){
                customerOrders.push(orders[id])
            }
        }
        if(!customerOrders.length){
            throw new Error(JSON.stringify({isError: true, error:'no matching order found'}))
        }
        return{
            content:[{type: 'text', text: JSON.stringify(customerOrders)}]
        }
    }
)


//cancel_order tool where we will update status of order only for pending orders 

server.registerTool(
    "cancel_order",
    {
        description: "by passing order id, it will check status of order and if its pending then we will cancel or else not",
        inputSchema: {
            order_id: z.string().describe("order id which you want to cancel order , eg: ORD-0000")
        }
    },
    async ({order_id}) => {
        if(!orders[order_id])
             throw new Error('no matching order found')
        const order = orders[order_id];
        if(order.status === 'pending'){
            orders[order_id].status = 'Cancelled'
             return {content:[{type: 'text', text:`${order_id} has be cancelled`}]}
        }
         throw new Error(JSON.stringify({isError: true, error: `invalid order id, this order already ${orders[order_id].status}`}))
    }
)

await server.connect(new StdioServerTransport());
// Build a small MCP server with 3 tools for a sample order system
// (for example get_order, list_orders_by_customer, cancel_order)
// using in-memory sample data. Give each tool a clear description and input schema,
// and return structured errors (is_error with a clear message) for bad input.
// Test each tool from an MCP client or the MCP Inspector.
// Read: https://modelcontextprotocol.io
