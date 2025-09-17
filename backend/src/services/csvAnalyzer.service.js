import fs from 'fs';
import csvParser from 'csv-parser';
import openaiService from '../utils/openai.js';

class CSVAnalyzerService {
  constructor() {
    this.maxSampleRows = 5;
  }

  async analyzeCSVStructure(filePath) {
    try {
      const sample = await this.extractCSVSample(filePath);
      const format = await this.inferFormatWithAI(sample);
      return format;
    } catch (error) {
      console.error('CSV analysis error:', error);
      throw new Error(`Failed to analyze CSV structure: ${error.message}`);
    }
  }

  async extractCSVSample(filePath) {
    return new Promise((resolve, reject) => {
      const rows = [];
      let headers = null;
      let rowCount = 0;

      fs.createReadStream(filePath)
        .pipe(csvParser())
        .on('headers', (headerList) => {
          headers = headerList;
        })
        .on('data', (row) => {
          if (rowCount < this.maxSampleRows) {
            rows.push(row);
            rowCount++;
          } else {
            // Stop reading after we have enough samples
            return;
          }
        })
        .on('end', () => {
          resolve({
            headers,
            sampleRows: rows,
            totalSampleRows: rowCount
          });
        })
        .on('error', (error) => {
          reject(error);
        });
    });
  }

  async inferFormatWithAI(sample) {
    const prompt = `
Analyze this CSV financial transaction data and determine the optimal parsing format.

Headers: ${JSON.stringify(sample.headers)}

Sample rows (first ${sample.sampleRows.length}):
${sample.sampleRows.map((row, i) => `Row ${i + 1}: ${JSON.stringify(row)}`).join('\n')}

Please identify:
1. Which column contains the DATE (look for dates like MM/DD/YYYY, posting dates, transaction dates)
2. Which column contains the DESCRIPTION (transaction descriptions, merchant names)
3. Which column contains the AMOUNT (monetary values, could be positive/negative or separate debit/credit)
4. The AMOUNT FORMAT:
   - "positive_negative": Single amount column with +/- values (where sign indicates debit/credit)
   - "debit_credit": Separate Debit and Credit columns
   - "absolute_with_type": Absolute amounts with separate transaction type column (like Details column with DEBIT/CREDIT values)
5. Which column indicates ACCOUNT TYPE or transaction type (optional)
6. The most likely DATE FORMAT based on the sample data
7. What type of financial institution this appears to be from

IMPORTANT: For Chase checking/savings accounts:
- If there's a "Details" column with DEBIT/CREDIT values, use "Details" as the type_column
- If there's a "Type" column with ACH_DEBIT/ACH_CREDIT values, use "Type" as the type_column
- Use "absolute_with_type" format when amounts are positive and transaction type is in a separate column

Respond with a JSON object in this exact format:
{
  "date_column": "exact_column_name",
  "description_column": "exact_column_name", 
  "amount_column": "exact_column_name",
  "credit_column": "exact_column_name_if_separate_or_null",
  "account_column": "exact_column_name_or_null",
  "type_column": "exact_column_name_or_null",
  "date_format": "MM/dd/yyyy_or_detected_format",
  "amount_format": "positive_negative_or_debit_credit_or_absolute_with_type",
  "detected_bank": "chase_bank_or_chase_credit_or_amex_or_citi_or_generic",
  "confidence": 95,
  "reasoning": "Brief explanation of detection logic"
}

Be very precise with column names - they must match exactly as they appear in the headers.
`;

    try {
      const response = await openaiService.generateCompletion(prompt);
      const format = JSON.parse(response);
      
      // Validate the response
      this.validateDetectedFormat(format, sample.headers);
      
      return format;
    } catch (error) {
      console.error('AI format detection failed:', error);
      // Fallback to heuristic detection
      return this.fallbackHeuristicDetection(sample);
    }
  }

  validateDetectedFormat(format, headers) {
    // Ensure required fields are present
    if (!format.date_column || !format.description_column || !format.amount_column) {
      throw new Error('AI failed to identify required columns');
    }

    // Ensure columns exist in headers
    const requiredColumns = [format.date_column, format.description_column, format.amount_column];
    if (format.credit_column) requiredColumns.push(format.credit_column);
    if (format.account_column) requiredColumns.push(format.account_column);
    if (format.type_column) requiredColumns.push(format.type_column);

    for (const col of requiredColumns) {
      if (col && !headers.includes(col)) {
        throw new Error(`Detected column '${col}' not found in CSV headers`);
      }
    }

    // Validate amount format
    const validFormats = ['positive_negative', 'debit_credit', 'absolute_with_type'];
    if (!validFormats.includes(format.amount_format)) {
      throw new Error(`Invalid amount format detected: ${format.amount_format}`);
    }

    return true;
  }

  fallbackHeuristicDetection(sample) {
    const headers = sample.headers.map(h => h.toLowerCase());
    
    // Heuristic column detection
    const dateColumn = this.findColumnByKeywords(sample.headers, ['date', 'posting', 'transaction']);
    const descColumn = this.findColumnByKeywords(sample.headers, ['description', 'memo', 'details']);
    const amountColumn = this.findColumnByKeywords(sample.headers, ['amount', 'total']);
    const creditColumn = this.findColumnByKeywords(sample.headers, ['credit']);
    const debitColumn = this.findColumnByKeywords(sample.headers, ['debit']);
    const typeColumn = this.findColumnByKeywords(sample.headers, ['type', 'category']);

    // Determine amount format
    let amountFormat = 'positive_negative';
    if (creditColumn && debitColumn) {
      amountFormat = 'debit_credit';
    } else if (typeColumn) {
      amountFormat = 'absolute_with_type';
    }

    return {
      date_column: dateColumn,
      description_column: descColumn,
      amount_column: amountColumn || debitColumn,
      credit_column: creditColumn,
      account_column: typeColumn,
      type_column: typeColumn,
      date_format: 'MM/dd/yyyy',
      amount_format: amountFormat,
      detected_bank: 'generic',
      confidence: 60,
      reasoning: 'Fallback heuristic detection based on column name keywords'
    };
  }

  findColumnByKeywords(headers, keywords) {
    for (const keyword of keywords) {
      const found = headers.find(header => 
        header.toLowerCase().includes(keyword.toLowerCase())
      );
      if (found) return found;
    }
    return null;
  }

  // Create a dynamic bank format object from AI detection
  createDynamicFormat(detectedFormat) {
    return {
      bank: detectedFormat.detected_bank || 'ai_detected',
      date_column: detectedFormat.date_column,
      description_column: detectedFormat.description_column,
      amount_column: detectedFormat.amount_column,
      credit_column: detectedFormat.credit_column,
      account_column: detectedFormat.account_column,
      type_column: detectedFormat.type_column,
      date_format: detectedFormat.date_format || 'MM/dd/yyyy',
      amount_format: detectedFormat.amount_format || 'positive_negative',
      confidence: detectedFormat.confidence || 70,
      reasoning: detectedFormat.reasoning || 'AI-powered format detection'
    };
  }
}

export default new CSVAnalyzerService();