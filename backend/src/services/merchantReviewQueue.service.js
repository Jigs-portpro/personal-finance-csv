import { v4 as uuidv4 } from 'uuid';
import MerchantReview from '../models/merchantReview.model.js';

class MerchantReviewQueueService {
  constructor() {
    this.reviewCache = new Map();
  }

  async addToReviewQueue(transactionData, verificationResult, reason = 'unverified_merchant') {
    try {
      const reviewId = `review_${uuidv4()}`;

      // Determine priority based on transaction amount and frequency
      const priority = this.calculatePriority(transactionData, verificationResult);

      const reviewItem = new MerchantReview({
        review_id: reviewId,
        original_description: transactionData.original_description,
        cleaned_description: transactionData.cleaned_description || transactionData.original_description,
        suggested_category: transactionData.category,
        suggested_subcategory: transactionData.subcategory,
        verification_result: {
          is_real_business: verificationResult.is_real_business,
          business_type: verificationResult.business_type,
          confidence: verificationResult.confidence,
          reasoning: verificationResult.reasoning
        },
        transaction_count: 1,
        total_amount: Math.abs(transactionData.amount),
        priority,
        reviewer_notes: `Reason: ${reason}`
      });

      await reviewItem.save();
      console.log(`📋 Added to review queue: ${reviewItem.cleaned_description} (Priority: ${priority})`);

      return reviewId;

    } catch (error) {
      console.error('Error adding to review queue:', error);
      return null;
    }
  }

  calculatePriority(transactionData, verificationResult) {
    const amount = Math.abs(transactionData.amount);

    // High priority: Large amounts or very low confidence
    if (amount > 500 || verificationResult.confidence < 30) {
      return 'high';
    }

    // Medium priority: Moderate amounts or medium confidence
    if (amount > 100 || verificationResult.confidence < 60) {
      return 'medium';
    }

    // Low priority: Small amounts with reasonable confidence
    return 'low';
  }

  async updateExistingReview(merchantDescription, transactionData) {
    try {
      // Try to find existing review for this merchant
      const existingReview = await MerchantReview.findOne({
        cleaned_description: merchantDescription,
        review_status: 'pending'
      });

      if (existingReview) {
        await MerchantReview.updateTransactionStats(
          existingReview.review_id,
          Math.abs(transactionData.amount)
        );
        console.log(`📊 Updated review stats for: ${merchantDescription}`);
        return existingReview.review_id;
      }

      return null;
    } catch (error) {
      console.error('Error updating review stats:', error);
      return null;
    }
  }

  async getPendingReviews(limit = 50) {
    try {
      return await MerchantReview.find({
        review_status: 'pending'
      })
      .sort({
        priority: 1, // high = 1, medium = 2, low = 3
        transaction_count: -1,
        total_amount: -1
      })
      .limit(limit);
    } catch (error) {
      console.error('Error getting pending reviews:', error);
      return [];
    }
  }

  async getHighPriorityReviews() {
    try {
      return await MerchantReview.getPendingHighPriority();
    } catch (error) {
      console.error('Error getting high priority reviews:', error);
      return [];
    }
  }

  async approveReview(reviewId, approvedMerchantData, reviewerName) {
    try {
      const review = await MerchantReview.findOne({ review_id: reviewId });
      if (!review) {
        throw new Error('Review not found');
      }

      await review.markApproved(approvedMerchantData, reviewerName);
      console.log(`✅ Review approved: ${review.cleaned_description}`);

      return review;
    } catch (error) {
      console.error('Error approving review:', error);
      throw error;
    }
  }

  async rejectReview(reviewId, reason, reviewerName) {
    try {
      const review = await MerchantReview.findOne({ review_id: reviewId });
      if (!review) {
        throw new Error('Review not found');
      }

      await review.markRejected(reason, reviewerName);
      console.log(`❌ Review rejected: ${review.cleaned_description}`);

      return review;
    } catch (error) {
      console.error('Error rejecting review:', error);
      throw error;
    }
  }

  async getReviewStats() {
    try {
      const stats = await MerchantReview.aggregate([
        {
          $group: {
            _id: '$review_status',
            count: { $sum: 1 },
            total_amount: { $sum: '$total_amount' },
            total_transactions: { $sum: '$transaction_count' }
          }
        }
      ]);

      const priorityStats = await MerchantReview.aggregate([
        {
          $match: { review_status: 'pending' }
        },
        {
          $group: {
            _id: '$priority',
            count: { $sum: 1 }
          }
        }
      ]);

      return {
        by_status: stats,
        by_priority: priorityStats,
        timestamp: new Date()
      };
    } catch (error) {
      console.error('Error getting review stats:', error);
      return null;
    }
  }

  async cleanupOldReviews(daysOld = 30) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const result = await MerchantReview.deleteMany({
        review_status: { $in: ['approved', 'rejected'] },
        reviewed_at: { $lt: cutoffDate }
      });

      console.log(`🧹 Cleaned up ${result.deletedCount} old reviews`);
      return result.deletedCount;
    } catch (error) {
      console.error('Error cleaning up old reviews:', error);
      return 0;
    }
  }
}

export default new MerchantReviewQueueService();