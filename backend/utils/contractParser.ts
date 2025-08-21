import OpenAI from 'openai';
import pdf from 'pdf-parse';
import fs from 'fs/promises';
import { ParsedClause } from '../types/index.js';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

export class ContractParser {
  async parseContract(filePath: string): Promise<ParsedClause[]> {
    try {
      const buffer = await fs.readFile(filePath);
      const data = await pdf(buffer);
      const text = data.text;

      const systemPrompt = `You are a defense supply chain compliance expert. Extract DFARS, NIST, and ITAR clauses from the following contract text.

Return a JSON array of clauses with the following structure:
{
  "clauseId": "string (e.g., DFARS 252.204-7012)",
  "title": "string (full clause title)",
  "description": "string (brief description of requirements)",
  "requiredFlowDown": boolean (true if this clause must flow down to subcontractors)
}

Focus on these key clauses:
- DFARS 252.204-7012 (Safeguarding Covered Defense Information)
- DFARS 252.204-7019 (Notice of NIST SP 800-171 DoD Assessment Requirements)
- DFARS 252.204-7020 (NIST SP 800-171 DoD Basic Assessment Requirements)
- DFARS 252.225-7048 (Export-Controlled Items)
- Any ITAR-related clauses
- Any CMMC-related requirements

If no relevant clauses are found, return an empty array.`;

      const response = await openai.chat.completions.create({
        model: 'gpt-4',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Contract text:\n\n${text.substring(0, 50000)}` }
        ],
        temperature: 0.1,
        max_tokens: 4000
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response from OpenAI');
      }

      try {
        const clauses = JSON.parse(content) as ParsedClause[];
        return Array.isArray(clauses) ? clauses : [];
      } catch (parseError) {
        console.error('Failed to parse OpenAI response as JSON:', content);
        return this.fallbackParsing(text);
      }
    } catch (error) {
      console.error('Error parsing contract:', error);
      throw new Error('Failed to parse contract');
    }
  }

  private fallbackParsing(text: string): ParsedClause[] {
    const fallbackClauses: ParsedClause[] = [];
    
    const dfarsClauses = [
      {
        clauseId: 'DFARS 252.204-7012',
        title: 'Safeguarding Covered Defense Information and Cyber Incident Reporting',
        description: 'Requirements for protecting covered defense information and reporting cyber incidents',
        requiredFlowDown: true
      },
      {
        clauseId: 'DFARS 252.204-7019',
        title: 'Notice of NIST SP 800-171 DoD Assessment Requirements',
        description: 'Notice that contractor may be subject to DoD assessment of NIST SP 800-171 implementation',
        requiredFlowDown: true
      },
      {
        clauseId: 'DFARS 252.204-7020',
        title: 'NIST SP 800-171 DoD Basic Assessment Requirements',
        description: 'Requirements for basic assessment of NIST SP 800-171 security controls',
        requiredFlowDown: true
      }
    ];

    for (const clause of dfarsClauses) {
      if (text.toLowerCase().includes(clause.clauseId.toLowerCase())) {
        fallbackClauses.push(clause);
      }
    }

    return fallbackClauses;
  }
}