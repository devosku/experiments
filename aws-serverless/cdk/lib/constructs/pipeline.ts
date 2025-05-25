import { Construct } from "constructs";
import { StackProps } from "aws-cdk-lib";
import * as codepipeline from "aws-cdk-lib/aws-codepipeline";
import * as codepipeline_actions from "aws-cdk-lib/aws-codepipeline-actions";
import * as codebuild from "aws-cdk-lib/aws-codebuild";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as iam from "aws-cdk-lib/aws-iam";

interface PipelineProps extends StackProps {
    cloudfrontBucket: s3.IBucket;
    repoOwner: string;
    repoName: string;
    branch?: string;
    codeStarConnectionId: string;
}

export class Pipeline extends Construct {
    constructor(scope: Construct, id: string, props: PipelineProps) {
        super(scope, id);

        const sourceOutput = new codepipeline.Artifact();
        const reactBuildOutput = new codepipeline.Artifact("ReactBuildOutput");

        const reactBuildProject = new codebuild.PipelineProject(
            this,
            "ReactBuild",
            {
                buildSpec: codebuild.BuildSpec.fromObject({
                    version: "0.2",
                    phases: {
                        install: {
                            "runtime-versions": { nodejs: 22 },
                            commands: ["cd aws-serverless/react", "npm ci"],
                        },
                        build: {
                            commands: ["cd aws-serverless/react", "npm run build"],
                        },
                    },
                    artifacts: {
                        "base-directory": "aws-serverless/react/dist",
                        files: ["**/*"],
                    },
                }),
                environment: {
                    buildImage: codebuild.LinuxBuildImage.STANDARD_7_0,
                },
            }
        );

        props.cloudfrontBucket.grantReadWrite(reactBuildProject);

        const pipeline = new codepipeline.Pipeline(this, "Pipeline", {
            pipelineName: "AwsServerlessPipeline",
        });

        pipeline.addStage({
            stageName: "Source",
            actions: [
                new codepipeline_actions.CodeStarConnectionsSourceAction({
                    actionName: "GitHub_Source",
                    owner: props.repoOwner,
                    repo: props.repoName,
                    branch: props.branch || "main",
                    output: sourceOutput,
                    connectionArn: `arn:aws:codestar-connections:${this.node.tryGetContext(
                        "region"
                    )}:${this.node.tryGetContext("account")}:connection/${
                        props.codeStarConnectionId
                    }`,
                }),
            ],
        });

        const cdkDeployProject = new codebuild.PipelineProject(
            this,
            "CdkDeploy",
            {
                buildSpec: codebuild.BuildSpec.fromObject({
                    version: "0.2",
                    phases: {
                        install: {
                            "runtime-versions": { nodejs: 22 },
                            commands: ["npm install -g aws-cdk"],
                        },
                        build: {
                            commands: [
                                "cd aws-serverless/cdk",
                                "npm ci",
                                "cdk deploy --require-approval never",
                            ],
                        },
                    },
                }),
                environment: {
                    buildImage: codebuild.LinuxBuildImage.STANDARD_7_0,
                    privileged: true,
                },
            }
        );

        cdkDeployProject.addToRolePolicy(
            new iam.PolicyStatement({
                actions: [
                    "cloudformation:*",
                    "s3:*",
                    "iam:*",
                    "lambda:*",
                    "apigateway:*",
                    "dynamodb:*",
                ],
                resources: ["*"],
            })
        );

        pipeline.addStage({
            stageName: "DeployStack",
            actions: [
                new codepipeline_actions.CodeBuildAction({
                    actionName: "CDK_Deploy",
                    project: cdkDeployProject,
                    input: sourceOutput,
                }),
            ],
        });

        pipeline.addStage({
            stageName: "BuildReact",
            actions: [
                new codepipeline_actions.CodeBuildAction({
                    actionName: "Build_React",
                    project: reactBuildProject,
                    input: sourceOutput,
                    outputs: [reactBuildOutput],
                }),
            ],
        });

        pipeline.addStage({
            stageName: "DeployFrontend",
            actions: [
                new codepipeline_actions.S3DeployAction({
                    actionName: "S3_Deploy",
                    bucket: props.cloudfrontBucket,
                    input: reactBuildOutput,
                    extract: true,
                }),
            ],
        });
    }
}
