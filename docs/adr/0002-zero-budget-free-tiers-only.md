# Zero budget: free tiers only

The project spends no money. Every service runs on a free tier, and anything that would cost money is flagged before it is used. This rules out paid LLM APIs (Anthropic, OpenAI) and AWS.

AWS was considered seriously: the Free plan's credits (up to $200) would pay for Claude on Bedrock and for Textract's table extraction. It was rejected because the Free plan's terms say such accounts "should not be used for processing sensitive data", new accounts often start with zero Bedrock quota for Claude, the account closes when credits run out or after 6 months, and a leaked AWS key has the largest blast radius of any secret. AWS stays in the README as the paid path to scale.

## Consequences

- Answer quality and throughput are bounded by Groq's free limits (ADR 0004).
- Embeddings run on our own CPU (ADR 0003).
- Hosting is split across free tiers (ADR 0010).
