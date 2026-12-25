terraform {
  required_version = ">= 1.6.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}
variable "region" {
  type    = string
  default = "us-east-1"
}
variable "worker_role_arn" {
  description = "Exact trusted role running the sync worker"
  type        = string
  validation {
    condition     = can(regex("^arn:aws:iam::[0-9]{12}:role/[a-zA-Z0-9+=,.@_/-]+$", var.worker_role_arn))
    error_message = "Use an IAM role ARN."
  }
}
variable "external_id" {
  description = "External ID displayed by the selected workspace"
  type        = string
  validation {
    condition     = length(var.external_id) >= 24
    error_message = "Use the generated workspace external ID."
  }
}
variable "extended" {
  type    = bool
  default = false
}
variable "billing" {
  type    = bool
  default = false
}
provider "aws" {
  region = var.region
}
resource "aws_iam_role" "reader" {
  name_prefix = "OperviaRead-"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { AWS = var.worker_role_arn }
      Condition = { StringEquals = { "sts:ExternalId" = var.external_id } }
    }]
  })
}
resource "aws_iam_role_policy" "read" {
  role = aws_iam_role.reader.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = concat([
        "ec2:DescribeInstances", "ec2:DescribeSecurityGroups",
        "ec2:DescribeVpcs", "ec2:DescribeSubnets", "iam:ListUsers",
        "s3:ListAllMyBuckets", "cloudwatch:DescribeAlarms", "cloudwatch:GetMetricStatistics"
      ], var.extended ? ["ec2:DescribeVolumes", "rds:DescribeDBInstances", "lambda:ListFunctions", "elasticloadbalancing:DescribeLoadBalancers", "autoscaling:DescribeAutoScalingGroups"] : [], var.billing ? ["ce:GetCostAndUsage", "budgets:ViewBudget"] : [])
      Resource = "*"
    }, {
      Effect   = "Allow"
      Action   = "s3:GetBucketPolicyStatus"
      Resource = "arn:aws:s3:::*"
    }]
  })
}
output "role_arn" {
  value = aws_iam_role.reader.arn
}
