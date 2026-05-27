/**
 * Lambda: EC2 Scheduled Start/Stop
 * ─────────────────────────────────
 * Triggered by EventBridge rules:
 *   Stop:  cron(0 16 * * ? *)  → 10:00 PM IST (UTC+5:30 = 16:30 UTC ≈ 16:00)
 *   Start: cron(30 2 * * ? *)  → 8:00  AM IST
 *
 * Environment variables (set in Lambda console):
 *   INSTANCE_IDS  — comma-separated EC2 instance IDs, e.g. "i-0abc123,i-0def456"
 *   ACTION        — "start" or "stop"
 *   SNS_TOPIC_ARN — (optional) SNS topic ARN to notify on action
 *
 * IAM Role required permissions:
 *   - ec2:StartInstances
 *   - ec2:StopInstances
 *   - ec2:DescribeInstanceStatus
 *   - sns:Publish  (if using SNS notifications)
 */

const { EC2Client, StartInstancesCommand, StopInstancesCommand, DescribeInstanceStatusCommand } = require('@aws-sdk/client-ec2');
const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');

const ec2    = new EC2Client({ region: process.env.AWS_REGION || 'ap-south-1' });
const sns    = new SNSClient({ region: process.env.AWS_REGION || 'ap-south-1' });

exports.handler = async (event) => {
  const action      = (process.env.ACTION || event.action || '').toLowerCase();
  const instanceIds = (process.env.INSTANCE_IDS || event.instanceIds || '')
    .split(',')
    .map(id => id.trim())
    .filter(Boolean);

  if (!instanceIds.length) {
    throw new Error('No instance IDs provided. Set INSTANCE_IDS environment variable.');
  }
  if (!['start', 'stop'].includes(action)) {
    throw new Error(`Invalid ACTION: "${action}". Must be "start" or "stop".`);
  }

  console.log(`🕐 Action: ${action.toUpperCase()} | Instances: ${instanceIds.join(', ')}`);

  let result;
  try {
    if (action === 'start') {
      const cmd = new StartInstancesCommand({ InstanceIds: instanceIds });
      result = await ec2.send(cmd);
      console.log('✅ Start command sent:', JSON.stringify(result.StartingInstances));
    } else {
      const cmd = new StopInstancesCommand({ InstanceIds: instanceIds });
      result = await ec2.send(cmd);
      console.log('✅ Stop command sent:', JSON.stringify(result.StoppingInstances));
    }
  } catch (err) {
    console.error('❌ EC2 command failed:', err.message);
    throw err;
  }

  // ── Optional SNS notification ──
  const topicArn = process.env.SNS_TOPIC_ARN;
  if (topicArn) {
    try {
      const timestamp = new Date().toISOString();
      const msg = `[SecureCloud] EC2 ${action.toUpperCase()} executed at ${timestamp}\nInstances: ${instanceIds.join(', ')}`;
      await sns.send(new PublishCommand({
        TopicArn: topicArn,
        Subject:  `SecureCloud EC2 ${action.toUpperCase()}`,
        Message:  msg,
      }));
      console.log('📧 SNS notification sent');
    } catch (snsErr) {
      // Non-fatal — log and continue
      console.warn('⚠️  SNS notification failed (non-fatal):', snsErr.message);
    }
  }

  return {
    statusCode: 200,
    action,
    instanceIds,
    timestamp: new Date().toISOString(),
    message: `EC2 instances ${action === 'start' ? 'started' : 'stopped'} successfully`,
  };
};
