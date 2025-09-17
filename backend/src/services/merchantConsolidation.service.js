import stringSimilarity from 'string-similarity';
import Merchant from '../models/merchant.model.js';
import Transaction from '../models/transaction.model.js';

class MerchantConsolidationService {
  constructor() {
    this.consolidationThreshold = 0.85; // High threshold for auto-suggestions
    this.reviewThreshold = 0.75; // Lower threshold for manual review suggestions
  }

  async findConsolidationOpportunities() {
    try {
      console.log('🔍 Scanning for merchant consolidation opportunities...');

      const merchants = await Merchant.find().lean();
      const opportunities = [];

      for (let i = 0; i < merchants.length; i++) {
        for (let j = i + 1; j < merchants.length; j++) {
          const merchantA = merchants[i];
          const merchantB = merchants[j];

          const analysis = await this.analyzeMerchantSimilarity(merchantA, merchantB);

          if (analysis.should_consolidate) {
            opportunities.push({
              primary_merchant: merchantA,
              secondary_merchant: merchantB,
              similarity_score: analysis.similarity_score,
              match_type: analysis.match_type,
              confidence: analysis.confidence,
              suggested_action: analysis.suggested_action,
              reasoning: analysis.reasoning,
              potential_impact: await this.calculateConsolidationImpact(merchantA, merchantB)
            });
          }
        }
      }

      // Sort by confidence and potential impact
      opportunities.sort((a, b) => {
        if (a.confidence !== b.confidence) {
          return b.confidence - a.confidence;
        }
        return b.potential_impact.total_transactions - a.potential_impact.total_transactions;
      });

      console.log(`📊 Found ${opportunities.length} consolidation opportunities`);
      return opportunities;

    } catch (error) {
      console.error('Error finding consolidation opportunities:', error);
      return [];
    }
  }

  async analyzeMerchantSimilarity(merchantA, merchantB) {
    const results = {
      similarity_score: 0,
      match_type: '',
      should_consolidate: false,
      confidence: 0,
      suggested_action: 'none',
      reasoning: ''
    };

    // 1. Check clean_name similarity
    const cleanNameSimilarity = stringSimilarity.compareTwoStrings(
      merchantA.clean_name.toLowerCase(),
      merchantB.clean_name.toLowerCase()
    );

    // 2. Check cross-reference with original_names
    let maxOriginalSimilarity = 0;
    let bestOriginalMatch = '';

    for (const nameA of merchantA.original_names || []) {
      for (const nameB of merchantB.original_names || []) {
        const similarity = stringSimilarity.compareTwoStrings(
          nameA.toLowerCase(),
          nameB.toLowerCase()
        );
        if (similarity > maxOriginalSimilarity) {
          maxOriginalSimilarity = similarity;
          bestOriginalMatch = `${nameA} <-> ${nameB}`;
        }
      }
    }

    // 3. Check if one merchant's clean_name matches the other's original_names
    let crossReferenceSimilarity = 0;
    for (const originalName of merchantB.original_names || []) {
      const similarity = stringSimilarity.compareTwoStrings(
        merchantA.clean_name.toLowerCase(),
        originalName.toLowerCase()
      );
      crossReferenceSimilarity = Math.max(crossReferenceSimilarity, similarity);
    }

    for (const originalName of merchantA.original_names || []) {
      const similarity = stringSimilarity.compareTwoStrings(
        merchantB.clean_name.toLowerCase(),
        originalName.toLowerCase()
      );
      crossReferenceSimilarity = Math.max(crossReferenceSimilarity, similarity);
    }

    // 4. Check partial word overlap
    const wordOverlap = this.calculateWordOverlap(merchantA.clean_name, merchantB.clean_name);

    // Determine best match
    const bestScore = Math.max(cleanNameSimilarity, maxOriginalSimilarity, crossReferenceSimilarity, wordOverlap.score);
    results.similarity_score = bestScore;

    if (bestScore === cleanNameSimilarity) {
      results.match_type = 'clean_name';
      results.reasoning = `Clean names are ${Math.round(bestScore * 100)}% similar`;
    } else if (bestScore === maxOriginalSimilarity) {
      results.match_type = 'original_names';
      results.reasoning = `Original names match: ${bestOriginalMatch} (${Math.round(bestScore * 100)}%)`;
    } else if (bestScore === crossReferenceSimilarity) {
      results.match_type = 'cross_reference';
      results.reasoning = `Clean name of one matches original name of other (${Math.round(bestScore * 100)}%)`;
    } else {
      results.match_type = 'word_overlap';
      results.reasoning = `Significant word overlap detected (${Math.round(bestScore * 100)}%)`;
    }

    // Determine confidence and action
    if (bestScore >= 0.95) {
      results.should_consolidate = true;
      results.confidence = 95;
      results.suggested_action = 'auto_merge';
      results.reasoning += ' - Very high confidence, safe to auto-merge';
    } else if (bestScore >= this.consolidationThreshold) {
      results.should_consolidate = true;
      results.confidence = 85;
      results.suggested_action = 'manual_review_high';
      results.reasoning += ' - High confidence, recommend manual review';
    } else if (bestScore >= this.reviewThreshold) {
      results.should_consolidate = true;
      results.confidence = 70;
      results.suggested_action = 'manual_review_medium';
      results.reasoning += ' - Medium confidence, consider manual review';
    }

    // Additional validation: Check if categories match
    if (results.should_consolidate && merchantA.category !== merchantB.category) {
      results.confidence -= 15;
      results.reasoning += ` (Warning: Category mismatch - ${merchantA.category} vs ${merchantB.category})`;
      if (results.suggested_action === 'auto_merge') {
        results.suggested_action = 'manual_review_high';
      }
    }

    return results;
  }

  calculateWordOverlap(nameA, nameB) {
    const wordsA = nameA.toLowerCase().split(/\s+/).filter(word =>
      word.length > 2 && !['inc', 'llc', 'corp', 'co', 'store', 'shop'].includes(word)
    );

    const wordsB = nameB.toLowerCase().split(/\s+/).filter(word =>
      word.length > 2 && !['inc', 'llc', 'corp', 'co', 'store', 'shop'].includes(word)
    );

    if (wordsA.length === 0 || wordsB.length === 0) return { score: 0, type: 'no_words' };

    const overlap = wordsA.filter(wordA =>
      wordsB.some(wordB => stringSimilarity.compareTwoStrings(wordA, wordB) > 0.8)
    ).length;

    const score = overlap / Math.max(wordsA.length, wordsB.length);
    return { score, type: 'word_overlap' };
  }

  async calculateConsolidationImpact(merchantA, merchantB) {
    try {
      const [transactionsA, transactionsB] = await Promise.all([
        Transaction.countDocuments({ merchant_id: merchantA.merchant_id }),
        Transaction.countDocuments({ merchant_id: merchantB.merchant_id })
      ]);

      return {
        total_transactions: transactionsA + transactionsB,
        primary_transactions: transactionsA,
        secondary_transactions: transactionsB,
        consolidation_benefit: transactionsA + transactionsB > 5 ? 'high' : 'medium'
      };
    } catch (error) {
      console.error('Error calculating consolidation impact:', error);
      return { total_transactions: 0, consolidation_benefit: 'unknown' };
    }
  }

  async performMerchantMerge(primaryMerchantId, secondaryMerchantId, mergerConfig = {}) {
    try {
      console.log(`🔄 Merging merchants: ${secondaryMerchantId} -> ${primaryMerchantId}`);

      const [primaryMerchant, secondaryMerchant] = await Promise.all([
        Merchant.findOne({ merchant_id: primaryMerchantId }),
        Merchant.findOne({ merchant_id: secondaryMerchantId })
      ]);

      if (!primaryMerchant || !secondaryMerchant) {
        throw new Error('One or both merchants not found');
      }

      // 1. Update all transactions to point to primary merchant
      const transactionUpdateResult = await Transaction.updateMany(
        { merchant_id: secondaryMerchantId },
        { merchant_id: primaryMerchantId }
      );

      // 2. Merge original names and match patterns
      const combinedOriginalNames = [...new Set([
        ...primaryMerchant.original_names,
        ...secondaryMerchant.original_names,
        secondaryMerchant.clean_name
      ])];

      const combinedMatchPatterns = [...new Set([
        ...(primaryMerchant.match_patterns || []),
        ...(secondaryMerchant.match_patterns || [])
      ])];

      // 3. Update primary merchant with merged data
      primaryMerchant.original_names = combinedOriginalNames;
      primaryMerchant.match_patterns = combinedMatchPatterns;

      // Use higher confidence score
      primaryMerchant.confidence_score = Math.max(
        primaryMerchant.confidence_score,
        secondaryMerchant.confidence_score
      );

      // Override category if specified in config
      if (mergerConfig.category) {
        primaryMerchant.category = mergerConfig.category;
        primaryMerchant.subcategory = mergerConfig.subcategory;
      }

      await primaryMerchant.save();

      // 4. Delete secondary merchant
      await Merchant.deleteOne({ merchant_id: secondaryMerchantId });

      console.log(`✅ Merge completed: ${transactionUpdateResult.modifiedCount} transactions updated`);

      return {
        success: true,
        transactions_updated: transactionUpdateResult.modifiedCount,
        merged_original_names: combinedOriginalNames.length,
        merged_match_patterns: combinedMatchPatterns.length
      };

    } catch (error) {
      console.error('Error performing merchant merge:', error);
      throw error;
    }
  }

  async getConsolidationStats() {
    try {
      const totalMerchants = await Merchant.countDocuments();
      const opportunities = await this.findConsolidationOpportunities();

      const stats = {
        total_merchants: totalMerchants,
        consolidation_opportunities: opportunities.length,
        high_confidence: opportunities.filter(op => op.confidence >= 85).length,
        medium_confidence: opportunities.filter(op => op.confidence >= 70 && op.confidence < 85).length,
        potential_reduction: opportunities.length,
        efficiency_gain: totalMerchants > 0 ? Math.round((opportunities.length / totalMerchants) * 100) : 0
      };

      return stats;
    } catch (error) {
      console.error('Error getting consolidation stats:', error);
      return null;
    }
  }
}

export default new MerchantConsolidationService();